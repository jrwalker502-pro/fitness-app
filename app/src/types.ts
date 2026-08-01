// Shape of one record in exercises.json (hasaneyldrm/exercises-dataset).
// Verified against the real data — see fitness-app/docs/research-findings.json.
export interface Exercise {
  id: string // zero-padded 4-digit string, e.g. "0001" — keep as text
  name: string
  category: string
  body_part: string
  equipment: string
  instructions: Record<string, string> // { en, es, it, tr, ru, zh, hi, pl, ko }
  instruction_steps: Record<string, string[]> // per-language array of steps
  muscle_group: string // primary synergist (free text, 29 messy values)
  secondary_muscles: string[]
  target: string // primary target muscle (19 cleaner values)
  image: string // relative path, e.g. "images/0001-2gPfomN.jpg"
  gif_url: string // relative path, e.g. "videos/0001-2gPfomN.gif"
  media_id: string
  created_at: string
  attribution: string // "© Gym visual — https://gymvisual.com/"
}
