import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

import dbConnect from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health          liveness: the process answers.
 * GET /api/health?ready=1  readiness: MongoDB answers too (503 if not).
 */
export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!request.nextUrl.searchParams.has('ready')) {
    return NextResponse.json({ status: 'healthy', service: 'easyshop' }, { headers });
  }
  try {
    await dbConnect();
    await mongoose.connection.db!.admin().ping();
    return NextResponse.json({ status: 'healthy', service: 'easyshop', database: 'up' }, { headers });
  } catch {
    return NextResponse.json({ status: 'unhealthy', service: 'easyshop', database: 'down' }, { status: 503, headers });
  }
}
