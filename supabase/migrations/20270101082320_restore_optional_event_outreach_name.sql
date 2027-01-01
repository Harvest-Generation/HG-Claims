-- Restore optional claim context using the existing fields.
BEGIN;
CREATE OR REPLACE FUNCTION private.validate_claim_context(p_team uuid,p_kind text,p_value uuid,p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
#variable_conflict use_column
DECLARE required_kind text;
BEGIN
 SELECT context_kind INTO required_kind FROM public.ministries WHERE id=p_team AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active Team'; END IF;
 IF required_kind IS NOT NULL AND p_kind IS NOT NULL AND p_kind IS DISTINCT FROM required_kind THEN RAISE EXCEPTION 'Complete the required team-specific field'; END IF;
 IF p_kind IS NOT NULL AND p_kind NOT IN ('SPEAKER','EVENT','MISSION','MEETING') THEN RAISE EXCEPTION 'Invalid team context'; END IF;
 IF required_kind IS NULL AND p_kind IS NOT NULL AND p_kind<>'EVENT' THEN RAISE EXCEPTION 'Only optional Event applies to this Team'; END IF;
 IF p_kind IS NOT NULL AND nullif(trim(p_name),'') IS NULL THEN RAISE EXCEPTION 'Enter the context name'; END IF;
 IF p_value IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.claim_dropdown_values WHERE id=p_value AND kind=p_kind AND is_active AND name=p_name) THEN RAISE EXCEPTION 'Choose an active dropdown value or Other'; END IF;
END $$;

-- Let recurring drafts accept the same editable context as ordinary drafts.
DO $migration$
DECLARE
 definition text = pg_get_functiondef('private.save_claim_v2(text,jsonb)'::regprocedure);
 old_context text = $old$'claimant_phone',c.claimant_phone,'ministry_id',c.ministry_id,'purpose',c.purpose,
   'context_kind',c.context_kind,'context_value_id',c.context_value_id,'context_name',c.context_name$old$;
BEGIN
 IF position(old_context IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected recurring claim function definition';
 END IF;
 definition=replace(definition,old_context,$new$'claimant_phone',c.claimant_phone,'ministry_id',c.ministry_id,'purpose',c.purpose$new$);
 definition=replace(definition,
  'IF c.recurring_schedule_id IS NOT NULL AND c.context_kind IS NULL THEN',
  'IF c.recurring_schedule_id IS NOT NULL AND nullif(payload->>''context_kind'','''') IS NULL THEN');
 EXECUTE definition;
END $migration$;
COMMIT;
