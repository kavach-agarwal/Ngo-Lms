
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://rvflfcgncdjzqytubqqc.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2ZmxmY2duY2RqenF5dHVicXFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5ODU3NTEsImV4cCI6MjA5NTU2MTc1MX0.Ur9XPB8sCaeQ-2U3FlcseOSiEEALE6ioMM2ieo2bNA4'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  functions: {
    region: 'ap-south-1' // optional but helps stability in India
  }
})