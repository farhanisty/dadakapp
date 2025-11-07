// src/config/supabase.js
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

console.log(supabaseUrl)
console.log(supabaseAnonKey)

// Gunakan 'createClientComponentClient' untuk klien sisi klien (misalnya, di React)
// atau 'createClient' untuk sisi server/Node.js
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

