# EduPulse CRM — Personal Lead & Student Management System

## Quick Deployment Checklist
1. Extract this ZIP folder.
2. Upload all files inside this folder (`index.html`, `package.json`, `vite.config.js`, `src/`, `supabase/`) to a private GitHub repository.
3. Import that GitHub repository into **Vercel**.
4. In Vercel's **Environment Variables** section, add:
   - `VITE_SUPABASE_URL` = Your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = Your Supabase Publishable Key (`sb_publishable_...`)
5. Click **Deploy**.
