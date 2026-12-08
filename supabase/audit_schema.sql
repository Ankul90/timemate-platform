-- TimeMate read-only database audit
-- Run in Supabase SQL Editor. This query does not modify data or policies.

SELECT jsonb_pretty(
  jsonb_build_object(
    'tables',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'table_name', c.table_name,
            'column_name', c.column_name,
            'data_type', c.data_type,
            'is_nullable', c.is_nullable,
            'column_default', c.column_default
          )
          ORDER BY c.table_name, c.ordinal_position
        ),
        '[]'::jsonb
      )
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name IN (
          'profiles',
          'companion_profiles',
          'bookings',
          'timemate_notifications',
          'conversations',
          'messages',
          'favorites'
        )
    ),
    'rls_tables',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'table_name', t.tablename,
            'rls_enabled', t.rowsecurity,
            'force_rls', t.forcerowsecurity
          )
          ORDER BY t.tablename
        ),
        '[]'::jsonb
      )
      FROM pg_tables p
      JOIN pg_class t ON t.relname = p.tablename
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE p.schemaname = 'public'
        AND n.nspname = 'public'
        AND p.tablename IN (
          'profiles',
          'companion_profiles',
          'bookings',
          'timemate_notifications',
          'conversations',
          'messages',
          'favorites'
        )
    ),
    'policies',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'table_name', policyname,
            'policy_name', policyname,
            'command', cmd,
            'roles', roles,
            'using_expression', qual,
            'check_expression', with_check
          )
          ORDER BY tablename, policyname
        ),
        '[]'::jsonb
      )
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename IN (
          'profiles',
          'companion_profiles',
          'bookings',
          'timemate_notifications',
          'conversations',
          'messages',
          'favorites'
        )
    ),
    'admin_function',
    (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'function_name', p.proname,
            'definition', pg_get_functiondef(p.oid)
          )
        ),
        '[]'::jsonb
      )
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'timemate_is_admin'
    )
  )
) AS timemate_database_audit;
