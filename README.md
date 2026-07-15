# JVP Roads - Driving License Training Game

This project is a browser-based car driving simulator focused on **license training**.
The current version teaches core traffic discipline through real-time checks and penalties.

## Current Features

- Top-down playable driving scene (desktop and mobile-friendly controls).
- Traffic signal system with full cycle:
	- Green -> Yellow -> Red.
- Junction turn training:
	- Route-based left/right/straight turn sequence.
	- Indicator usage checks at junctions.
	- Steering commitment checks during turns.
- Pedestrian crossing system with right-of-way checks:
	- Pedestrians appear at zebra crossing during red phase.
	- Major fault if driver fails to yield while crossing is occupied.
- Route guidance mini-map in HUD with next-turn distance.
- Enhanced attraction graphics:
	- Curved roads, roadside trees, shops, street lights, billboards.
	- Day/night tint cycle and rain overlay.
- Scenario-based driving tests:
	- Traffic Signals and Rules mode.
	- Parallel Parking mode.
	- Hill Start mode.
	- Reverse Track mode.
- Examiner report with fault categories:
	- Minor faults and major faults tracked separately.
	- Final grade forecast and session completion grade.
- Rule checks with fault logging:
	- Speed limit enforcement.
	- Red light stop-line crossing detection.
	- Lane boundary discipline.
	- Collision penalties against traffic cars.

## Run the Game

This is a zero-build static project.

1. Open `index.html` directly in your browser.
2. Or serve the folder with any static server.

Example with Node:

```bash
npx serve .
```

Then open the local URL shown in terminal.

## Controls

- `W` / `ArrowUp`: Accelerate
- `S` / `ArrowDown`: Brake/Reverse
- `A` / `ArrowLeft`: Steer Left
- `D` / `ArrowRight`: Steer Right
- `Q`: Toggle left indicator
- `E`: Toggle right indicator
- `C`: Cancel indicators
- `R`: Restart Session
- Scenario dropdown in right panel: switch test mode
- `Complete and Grade` button: finalize current exam report

On mobile, use on-screen touch buttons.

## Project Files

- `index.html` -> Game layout and HUD
- `styles.css` -> UI styles and responsive layout
- `game.js` -> Game loop, traffic logic, rule engine

## Next Development Roadmap

To turn this into a stronger driving license simulator, implement next:

1. Multi-junction city map (roundabouts, T-junctions, one-way roads).
2. Advanced signs: no parking, no entry, U-turn restrictions.
3. Weather and night-driving scenarios for low-visibility training.
4. Detailed examiner analytics per maneuver step.
5. User profile + history tracking for repeated practice sessions.
6. Adaptive AI traffic behaviors by difficulty.

## Goal

The final target is a practical training game where a learner can repeatedly practice and pass a realistic rule-based driving assessment.
