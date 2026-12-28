import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/lib/auth/utils";
import User from "@/lib/models/user";
import dbConnect from "@/lib/db";
import { deletePersonalData } from "@/lib/account/personal-data";
import { apiError } from "@/lib/api/errors";
import { clearLoginFailures, clientAddress, loginRetryAfter, recordLoginFailure } from "@/lib/auth/login-limiter";
import { SESSION_COOKIE, expiredCookieOptions } from "@/lib/auth/session";
import { CheckoutError } from "@/lib/commerce/checkout-service";
import { PaymentError } from "@/lib/payments/order-payments";

/** Public profile: never the password hash or the Google subject id. */
function toProfile(user: {
  toObject(): Record<string, unknown>;
  password?: string;
  googleSub?: string;
}) {
  const data = user.toObject();
  delete data.password;
  delete data.googleSub;
  return {
    ...data,
    googleLinked: Boolean(user.googleSub),
    hasPassword: Boolean(user.password),
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await isAuthenticated(request);
    if (!auth) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    await dbConnect();
    const user = await User.findById(auth.userId).select("+password +googleSub");
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(toProfile(user), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {

    return NextResponse.json(
      { error: "Error fetching user data" },
      { status: 500 }
    );
  }
}

const profileUpdateSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(60, "Name must contain at most 60 characters")
    .regex(/^[^<>]*$/, "Name contains invalid characters"),
});

/** PATCH /api/auth/me: update the signed-in user's display name. */
export async function PATCH(request: NextRequest) {
  try {
    const auth = await isAuthenticated(request);
    if (!auth) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const parsed = profileUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile" },
        { status: 400 }
      );
    }

    await dbConnect();
    const user = await User.findById(auth.userId).select("+password +googleSub");
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    user.name = parsed.data.name;
    await user.save();

    return NextResponse.json(toProfile(user), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error: unknown) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not update profile" }, { status: 500 });
  }
}

const deleteSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().max(200).optional(),
});

/** DELETE /api/auth/me: deletes the account. Needs the email address and, if the account has one, the password. */
export async function DELETE(request: NextRequest) {
  try {
    const auth = await isAuthenticated(request);
    if (!auth) return apiError("Authentication required", 401);
    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success) return apiError("Please enter your email address", 400);

    await dbConnect();
    const user = await User.findById(auth.userId).select("+password");
    if (!user) return apiError("Authentication required", 401);
    if (user.role !== "user") return apiError("Administrator accounts cannot be deleted here", 403);
    if (parsed.data.email !== user.email) return apiError("This is not the email address of your account", 400);

    const address = clientAddress(request.headers);
    if (loginRetryAfter(address, user.email) > 0) return apiError("Too many attempts. Please try again later.", 429);
    if (user.password && !(await user.matchPassword(parsed.data.password ?? ""))) {
      recordLoginFailure(address, user.email);
      return apiError("The password is not correct", 403);
    }

    await deletePersonalData(auth.userId);
    clearLoginFailures(address, user.email);
    const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, "", expiredCookieOptions());
    return response;
  } catch (error: unknown) {
    if (error instanceof SyntaxError) return apiError("Invalid JSON payload", 400);
    if (error instanceof CheckoutError || error instanceof PaymentError) return apiError(error.message, error.status);
    return apiError("Could not delete the account", 500);
  }
}
