# Validation record — December 26, 2026

This public summary deliberately omits account names, URLs of private repositories, organization identifiers, and raw reports. The live claims below are based on terminal output and the dashboard shared by the project operator. They are not independently attested by the competition organizers.

## Completed checks

- The project operator created an authorized private repository of nine synthetic planning issues and configured a repository-limited, read-only GitHub credential in a custom Fly.io connector.
- A first Sprite capture showed baseline J14, simulated disruption J18, recovery J16, and 67 recovery alternatives.
- A controlled estimate change was reflected in the second cloud report, with J17, J21 and J19. The dashboard showed it as a cloud report. The underlying project data was synthetic.
- The local Station displayed synchronized state, a successful GitHub poll, and no cloud wake when nothing changed. The operator subsequently confirmed the workflow worked after the bounded cloud automation test.
- On December 26, the configurable distribution's pilot and decision runner were transferred to the Sprite and SHA-256 equality was confirmed by the operator. The operator then ran the native decision agent for one cycle.

## Operator-shared terminal excerpt (native agent)

```text
pilot.cjs : TRANSFERT VERIFIE
agent.cjs : TRANSFERT VERIFIE
DOMINO | LIVE_GATEWAY_UNATTESTED
Taches: 9 | Reference: J14 | Scenario: J18 | Recuperation: J16
Variantes de recuperation: 67
Contraintes verifiees: baseline, scenario, recovery
Lecture seule. Aucune modification distante. Les resultats sont des simulations.
DOMINO DECISION | INITIALIZE | delta none
```

The advisory decision recommended reviewing a hypothetical one-day acceleration of Scope definition and Calculation engine with the project owner. This is an INITIALIZE decision, not a demonstrated subsequent live decision by the new runner. Subsequent REVIEW_DELAY and NO_CHANGE decisions are reproducible using the offline fixture test.

## Reproducibility

`node test.cjs` checks fixture baseline, disruption, recovery, the single task estimate change, decision transitions, quota logic, explicit repository guard and dashboard script syntax. All fixture outputs are labeled FIXTURE. The raw live reports stay in the operator's private workspace. The repository mask in dashboard.html hides the displayed repo identity and GitHub links for recording, but does not remove private data from imported files; inspect task titles and avoid publishing those files.

## Limits

No independent gateway attestation; no measured actual time savings; no promised prize. The system provides deterministic, heuristic scenario analysis based on assumptions and human-provided estimates. The initial agent ran natively on the Sprite; continuous monitoring is optional and budget-limited.
