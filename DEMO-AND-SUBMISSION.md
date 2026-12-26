# Demo pack — review before submitting

## Proposed title

DOMINO — Your project, one move ahead

## Short English description

DOMINO is a personal project-planning agent on Fly.io Sprites. It reads authorized GitHub issues through a read-only connector, compares project snapshots, simulates disruptions and tests recovery plans, then publishes an advisory decision and a verifiable report. A lightweight local watcher avoids waking the Sprite when the project input is unchanged.

## Draft social post (do not publish automatically)

I built DOMINO for @flydotio Hack-mas: a read-only project counterfactual agent running on Sprites. It watches GitHub issue changes, simulates their downstream effects, compares recovery options and produces evidence you can inspect locally. No raw GitHub credentials in the Sprite, no automated edits. Demo: [VIDEO LINK] | Code: [PUBLIC CODE LINK]

Use this text only after verifying the clean code has been deployed and the video accurately shows the agent. Do not include a private repo URL, token, account email, private GitHub settings or complete AI conversations.

## 60–90 second video outline

| Seconds | Visual | Voice-over / caption |
|---|---|---|
| 0–8 | Dashboard before change | “A project change is rarely isolated. DOMINO maps its downstream effects.” |
| 8–18 | Explain read-only connector and scope (use diagram, not credential screen) | “A restricted connector gives the Sprite access to only an authorized demo repository.” |
| 18–30 | Real baseline; change one synthetic estimate, 5 → 8 days | “We change one test issue, not a production project.” |
| 30–43 | Watcher / Sprite output and automatic capture | “DOMINO detected the changed input and recomputed the model.” Only show the actual executed outcome. |
| 43–58 | Compare before J14 and after J17; show J21 stress and J19 recovery if the real capture supports these numbers | “The model exposes delay, dependency effects and possible recovery, with reproducible assumptions.” |
| 58–70 | Agent decision and verification | “It recommends review instead of editing the project. The checks validate the model's internal constraints, not real-world forecasts.” |
| 70–82 | Credit-aware watcher, no-change status, source link | “The local watcher skips unnecessary cloud executions. The agent saves report and decision state.” |
| 82–90 | End card | “DOMINO — Personal Project Counterfactuals. Built for Fly.io Hack-mas.” |

If you record a different before/after sequence, use the actual recorded numbers. Never present offline fixtures as live captures. The initial native decision has now been validated on the real setup by the operator. Show the actual terminal result; do not portray its INITIALIZE decision as a new live REVIEW_DELAY decision. The latter has been exercised in offline fixtures. For a screen capture, open dashboard.html and leave the repository identity mask on. Review every task title and any other visible window before recording.

## Checklist before public release

- Run `node test.cjs` and execute the new `agent.cjs` on the Sprite with the authorized restricted connector.
- Verify the actual video contains the final decision, status, and the report provenance label.
- Create a separate public code repository containing only this clean source package, not the private test repo.
- Confirm any country/payment questions with the organizer through your own chosen channel before committing meaningful resources. Entry appears open to Morocco on the listed country rules; exact payment method and banking acceptance are not specified in the hackathon page.
- Record a demo without revealing private tokens, credentials, unrelated windows, private conversations, or user/account metadata.
- Only when you personally approve: share the post with the demo link and tag @flydotio, then submit one entry through the official page.

Prize amounts are awards in a competition, not contracted payment or guaranteed revenue. Deadline: before midnight PST January 1, 2027 (UTC morning January 2). Official rules and entry form: https://fly.io/hackmas/

## Français — prochaine action

1. Extraire l'archive dans un nouveau dossier. Ne pas remplacer la Station déjà validée.
2. Dans ce dossier, lancer `node test.cjs` (tout est fictif et hors ligne).
3. Tester la version configurable du moteur et le nouvel agent sur le Sprite, dans un dossier distinct, avec les mêmes permissions de lecture.
4. Vérifier le contenu publiable, filmer la démonstration réelle et préparer la candidature. Rien n'est envoyé automatiquement.
