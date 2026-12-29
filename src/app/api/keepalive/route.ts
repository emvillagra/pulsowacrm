// ============================================================
// POST /api/keepalive
//
// Manual "keep the database awake" ping. Supabase's free plan pauses
// a project after about a week without activity; the Header button
// calls this once so a real query reaches Postgres.
//
// Signed-in members only (getCurrentAccount rejects anonymous callers)
// and rate-limited per user so it can't be hammered. Unlike /api/health
// the result is never cached: the whole point is to hit the database.
// ============================================================

import { NextResponse, connection } from "next/server";

import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/flows/admin-client";
import { probeDatabase } from "@/lib/health/report";
import {
  checkRateLimit,
  rateLimitResponse,
  RATE_LIMITS,
} from "@/lib/rate-limit";

const KEEPALIVE_TIMEOUT_MS = 8_000;

export async function POST() {
  try {
    await connection();
    const ctx = await getCurrentAccount();

    const limit = checkRateLimit(
      `admin:keepalive:${ctx.userId}`,
      RATE_LIMITS.adminAction,
    );
    if (!limit.success) return rateLimitResponse(limit);

    const database = await probeDatabase(supabaseAdmin, KEEPALIVE_TIMEOUT_MS);
    const ok = database === "ok";
    return NextResponse.json(
      { ok, database, at: new Date().toISOString() },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return toErrorResponse(err);
  }
}
