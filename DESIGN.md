# Design plan: signature effects

Each section gets one or two signature effects that fit what the section is about. All effects:

- load only on the page that uses them (dynamic import, after first paint, when in view);
- follow `prefers-reduced-motion: reduce` by showing the finished, still state;
- get a lighter version on coarse pointers and small screens (fewer particles, lower resolution, no cursor effects);
- sit behind real HTML: every word is selectable, readable by screen readers and by search engines.

Look and feel: Brighton's own navy (#13397a) and sky blue, the nib emblem, gold accents taken from the emblem, real school photos and the school's own words. No purple gradients, no frosted glass everywhere, no stock icon sets, no stock slogans.

| Section         | Signature effect                                                                                                                                          | Why it fits                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Home            | Liquid cursor reveal: the cursor wipes a Brighton-blue ink layer off the hero photo. 3D fly-through of the five stages (Pre-Primary to Senior Secondary). | Ink and pen nibs are in the emblem; the stages are a journey through the school. |
| About           | 3D fly-through timeline, 2010 to today.                                                                                                                   | 15 years told as distance travelled.                                             |
| Admissions      | Path reveal: enquiry, Open House, BEST, onboarding drawn as a glowing route on scroll.                                                                    | Admission is a step-by-step path; parents see where they are.                    |
| Curriculum      | Genie scroll: each stage pours out of an open book into its card.                                                                                         | Learning comes out of books, then takes its own shape.                           |
| Robotics        | Agentic cursor build: a swarm of tiny cursors flies in and assembles the page and a block robot; tap to rebuild.                                          | Robotics is building with code; the page builds itself.                          |
| Infrastructure  | Hyperspace tunnel of light opening onto each campus space.                                                                                                | A trip into the campus.                                                          |
| Events          | Particle disintegration between event photos.                                                                                                             | Events are bursts of energy that change into the next.                           |
| Rays (magazine) | Page turn and ink reveal for each issue.                                                                                                                  | A printed school magazine.                                                       |
| Lecture series  | Spotlight cursor over speaker portraits.                                                                                                                  | A stage and its speakers.                                                        |
| Alumni          | Constellation of names joining as stars.                                                                                                                  | Brighton's "rays" spread out but stay connected.                                 |
| Contact         | Route drawn from Raipur city to the Nardaha campus.                                                                                                       | Helps parents actually find the school.                                          |
| Prism (AI)      | Light beam splitting into colours when the chat opens.                                                                                                    | The assistant's name.                                                            |
| Global          | Liquid cursor (fine pointers only), magnetic buttons, View Transitions between pages.                                                                     | One consistent feel across the site.                                             |

Tech: Three.js for the 3D scenes (fly-through, tunnel), hand-written WebGL / canvas for liquid, particles and swarm. No heavy UI framework.
