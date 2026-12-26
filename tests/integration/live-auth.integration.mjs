import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const BASE = process.env.INTEGRATION_BASE_URL ?? "http://127.0.0.1:3000";
const runId = randomUUID();
const email = `integration-${runId}@example.test`;
const password = `Test-${randomUUID()}-A1!`;

let session = "";
let userId = "";

async function request(path, options = {}) {
    const headers = {
        Accept: "application/json",
        ...options.headers
    };

    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (options.auth && session) {
        headers.Cookie = session;
    }

    const response = await fetch(BASE + path, {
        method: options.method || "GET",
        headers,
        body: options.body === undefined
            ? undefined
            : JSON.stringify(options.body),
        redirect: "manual",
        signal: AbortSignal.timeout(20000)
    });

    const text = await response.text();

    let data;

    try {
        data = JSON.parse(text);
    } catch {
        data = null;
    }

    return {
        status: response.status,
        headers: response.headers,
        data
    };
}

function captureSession(response) {
    const cookies = response.headers.getSetCookie();

    const cookie = cookies.find(value =>
        /;\s*HttpOnly/i.test(value)
    );

    assert.ok(cookie, "Session cookie missing");
    assert.match(cookie, /;\s*Secure(?:;|$)/i);
    assert.match(cookie, /;\s*SameSite=Lax/i);

    session = cookie.split(";")[0];
}

test("EasyShop live integration suite", async t => {

    await t.test("IT-01: Application health", async () => {
        const r = await request("/api/health");

        assert.equal(r.status, 200);
        assert.equal(r.data.status, "healthy");
    });

    await t.test("IT-02: Product catalogue", async () => {
        const r = await request(
            "/api/products?page=1&limit=100"
        );

        assert.equal(r.status, 200);

        // The catalogue can be longer than one page.
        const products = [...r.data.products];

        for (let page = 2; page <= r.data.pagination.pages; page++) {
            const next = await request(
                `/api/products?page=${page}&limit=100`
            );

            assert.equal(next.status, 200);
            products.push(...next.data.products);
        }

        // Every product of .db/db.json, each once.
        assert.equal(products.length, 516);
        assert.equal(new Set(products.map(p => p.originalId)).size, 516);
    });

    await t.test("IT-03: Pagination", async () => {
        const first = await request(
            "/api/products?page=1&limit=5"
        );

        const second = await request(
            "/api/products?page=2&limit=5"
        );

        assert.equal(first.status, 200);
        assert.equal(second.status, 200);

        assert.equal(first.data.products.length, 5);
        assert.equal(second.data.products.length, 5);

        const ids = new Set(
            first.data.products.map(p => p._id)
        );

        assert.ok(second.data.products.every(
            p => !ids.has(p._id)
        ));
    });

    await t.test("IT-04: Product search", async () => {
        const r = await request(
            "/api/products?search=macbook"
        );

        assert.equal(r.status, 200);
        assert.ok(r.data.products.length > 0);

        assert.ok(r.data.products.every(
            p => /macbook/i.test(p.title + p.description)
        ));
    });

    await t.test("IT-05: Category filtering", async () => {
        const categories = {
            gadgets: 38, clothing: 61, grocery: 179,
            medicine: 21, bags: 13, makeup: 79,
            books: 27, bakery: 58, furniture: 40
        };

        for (const [category, count] of Object.entries(categories)) {
            const r = await request(
                `/api/products?shop_category=${category}&limit=100`
            );

            assert.equal(r.status, 200);
            assert.equal(r.data.pagination.total, count);

            assert.ok(r.data.products.every(
                p => p.shop_category === category
            ));
        }
    });

    await t.test("IT-06: Invalid pagination", async () => {
        for (const query of [
            "page=0",
            "limit=101",
            "page=-1",
            "limit=abc"
        ]) {
            const r = await request(
                `/api/products?${query}`
            );

            assert.equal(r.status, 400);
        }
    });

    await t.test("IT-07: Invalid price range", async () => {
        const r = await request(
            "/api/products?minPrice=100&maxPrice=10"
        );

        assert.equal(r.status, 400);
    });

    await t.test("IT-08: Unauthorized cart", async () => {
        const r = await request("/api/cart");

        assert.equal(r.status, 401);
    });

    await t.test("IT-09: Unauthorized orders", async () => {
        const r = await request("/api/orders");

        assert.equal(r.status, 401);
    });

    await t.test("IT-10: Invalid registration", async () => {
        const r = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "",
                email: "invalid-email",
                password: "123"
            }
        });

        assert.equal(r.status, 400);
    });

    await t.test("IT-11: Register customer", async () => {
        const r = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Integration Test Customer",
                email,
                password
            }
        });

        assert.equal(r.status, 201);
        assert.equal(r.data.success, true);
        assert.equal(r.data.user.role, "user");
        assert.equal(r.data.user.email, email);

        assert.ok(r.data.user.id);
        assert.equal(r.data.token, undefined);
        assert.equal(r.data.user.password, undefined);

        userId = r.data.user.id;

        captureSession(r);
    });

    await t.test("IT-12: Duplicate registration", async () => {
        const r = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Integration Test Customer",
                email,
                password
            }
        });

        assert.equal(r.status, 409);
    });

    await t.test("IT-13: Invalid credentials", async () => {
        const r = await request("/api/auth/login", {
            method: "POST",
            body: {
                email,
                password: "Incorrect-password-123!"
            }
        });

        assert.equal(r.status, 401);
    });

    await t.test("IT-14: Customer login", async () => {
        const r = await request("/api/auth/login", {
            method: "POST",
            body: { email, password }
        });

        assert.equal(r.status, 200);
        assert.equal(r.data.token, undefined);

        captureSession(r);
    });

    await t.test("IT-15: Authenticated cart", async () => {
        assert.ok(session);
        assert.ok(userId);

        const r = await request("/api/cart", {
            auth: true
        });

        assert.equal(r.status, 200);
    });

    await t.test("IT-16: Authenticated orders", async () => {
        const r = await request("/api/orders", {
            auth: true
        });

        assert.equal(r.status, 200);
    });

    await t.test("IT-17: Invalid session", async () => {
        const r = await request("/api/cart", {
            headers: {
                Cookie: session.split("=")[0] + "=invalid-token"
            }
        });

        assert.equal(r.status, 401);
    });

    await t.test("IT-18: Logout", async () => {
        const r = await request("/api/auth/logout", {
            method: "POST",
            auth: true
        });

        assert.equal(r.status, 200);

        const cookies = r.headers.getSetCookie();

        assert.ok(cookies.some(cookie =>
            /Max-Age=0|Expires=Thu,\s*01 Jan 1970/i.test(cookie)
        ));

        session = "";

        const cart = await request("/api/cart");

        assert.equal(cart.status, 401);
    });
});