-- QA-INT-02: customers could append arbitrary entries to the security log through
-- write_audit_log (actor was always themselves, so no impersonation, but log noise and
-- misleading entries were possible). The app writes audit rows only through
-- write_audit_log_as (service_role) and the SECURITY DEFINER business functions, which
-- call private.audit directly. Forward-only; no data changes.
revoke execute on function public.write_audit_log(text, text, text, jsonb) from authenticated;
grant execute on function public.write_audit_log(text, text, text, jsonb) to service_role;
