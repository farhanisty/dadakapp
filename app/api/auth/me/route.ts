import { NextResponse } from "next/server"
import jwt from "jsonwebtoken"

const SECRET_KEY = process.env.JWT_SECRET || "secret" // sesuaikan dengan key saat generate token

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization")
    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header missing" }, { status: 401 })
    }

    const token = authHeader.replace("Bearer ", "")

    let decoded: any
    try {
      decoded = jwt.verify(token, SECRET_KEY)
    } catch (err: any) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 })
    }

    // kembalikan hanya field yang dibutuhkan
    const user = {
      id: decoded.id,
      email: decoded.email,
    }

    return NextResponse.json(user)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: "Failed to fetch user" }, { status: 500 })
  }
}

