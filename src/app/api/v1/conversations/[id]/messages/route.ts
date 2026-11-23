import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002/api/v1';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const conversationId = params.id;
    const body = await request.json().catch(() => ({}));
    const authHeader = request.headers.get('authorization') || '';
    const cookieToken = request.cookies.get('token')?.value || '';

    const backendUrl = `${API_BASE_URL.replace(/\/+$/, '')}/conversations/${encodeURIComponent(conversationId)}/messages`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (authHeader) {
      headers['Authorization'] = authHeader;
    } else if (cookieToken) {
      headers['Authorization'] = `Bearer ${cookieToken}`;
    }

    const backendRes = await fetch(backendUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: any) {
    console.error('[API Proxy] Error forwarding conversation message:', error);
    return NextResponse.json(
      { success: false, error: { message: error.message || 'Failed to forward message' } },
      { status: 500 }
    );
  }
}

