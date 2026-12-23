-- =============================================================================
-- Gesundheitsschicht: `updated_at` setzt auch beim Anlegen der Server
--
-- Bisher setzte der Auslöser den Zeitpunkt nur bei UPDATE. Beim Anlegen galt
-- der Vorgabewert `now()`, solange ihn niemand mitschickt; ein Gerät konnte
-- also einen eigenen eintragen. Betroffen wären nur die eigenen Zeilen des
-- Kontos: die Zeilen-Richtlinien lassen keine anderen zu.
--
-- Die App schickt das Feld nicht mit und setzt diese Migration nicht voraus.
--
-- ZUGRIFF: unverändert, keine Richtlinie wird angefasst.
-- =============================================================================

drop trigger if exists health_entries_touch on public.health_entries;
create trigger health_entries_touch before insert or update on public.health_entries
  for each row execute function public.touch_updated_at();
