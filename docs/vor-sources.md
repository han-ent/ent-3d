# VOR and dizziness-test sources

The page is a study tool. The table in `src/vor/content/dizziness-tests.csv` is a paraphrase of a synthesis YS asked for on 2026-11-29. It is not a quotation. Do not add textbook pages, figures, or copied sentences.

Each row names the book, edition, chapter, and page, or the paper, that the paraphrase rests on. Grades are a draft. The journal-checking bot has not reviewed them. Where a number is marked C, or the grade says the numbers are C, the screen shows “기관마다 다름”: laboratories do not all use the same cutoff.

## Phase 1, what the screen uses now

The sign rules are in `src/vor/convention.ts`. Nystagmus is named by the fast phase. Left and right are the patient’s. Torsion is named by the upper pole of the eye. The drawing stays a CT view from the feet: nose up, the patient’s right on the left of the screen.

Canal axes are the Della Santina 2005 normals already stored in `public/vor/canals.json`. Any head rotation is projected onto those axes. The horizontal nine-station chain is one view of that same engine, not a second model.

Ewald’s second law is the inhibitory floor already in the engine. The floor is a setting. For vHIT, the table’s numeric cutoffs (gain below 0.7, a left-right difference above 0.3, bilateral loss below 0.6) are grade C and carry the institution badge. The idea of the test is graded separately, as A. Citations for that row: McGarvie 2015, Bárány Society 2022, and the 2017 bilateral vestibulopathy criterion.

Head-impulse gains and the spontaneous-nystagmus speeds already checked for this project are unchanged.

## Later, not on the screen yet

Positional tests (Dix-Hallpike, supine roll), spontaneous nystagmus with Alexander’s law and HINTS, caloric testing with a Jongkees calculator, VEMPs, and the rotary chair are rows in the same table so a later phase can read them. They are not shown yet.
