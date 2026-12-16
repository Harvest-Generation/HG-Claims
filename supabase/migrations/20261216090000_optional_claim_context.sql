-- The submit-claim form no longer requires a team-specific context
-- (speaker / event / mission / meeting name). Make it optional for every team:
-- when a claimant does supply one it must still match the team's kind
-- (or EVENT for teams without a kind) and carry a name.
CREATE OR REPLACE FUNCTION private.validate_claim_context(p_team uuid,p_kind text,p_value uuid,p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
#variable_conflict use_column
DECLARE required_kind text;
BEGIN
 SELECT context_kind INTO required_kind FROM public.ministries WHERE id=p_team AND is_active;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active Team'; END IF;
 IF p_kind IS NULL THEN RETURN; END IF;
 IF p_kind NOT IN ('SPEAKER','EVENT','MISSION','MEETING') THEN RAISE EXCEPTION 'Invalid team context'; END IF;
 IF required_kind IS NOT NULL AND p_kind<>required_kind THEN RAISE EXCEPTION 'This name does not apply to the claim''s Team'; END IF;
 IF required_kind IS NULL AND p_kind<>'EVENT' THEN RAISE EXCEPTION 'Only optional Event applies to this Team'; END IF;
 IF nullif(trim(p_name),'') IS NULL THEN RAISE EXCEPTION 'Enter the context name'; END IF;
 IF p_value IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.claim_dropdown_values WHERE id=p_value AND kind=p_kind AND is_active AND name=p_name) THEN RAISE EXCEPTION 'Choose an active dropdown value or Other'; END IF;
END $$;
REVOKE ALL ON FUNCTION private.validate_claim_context(uuid,text,uuid,text) FROM authenticated;
