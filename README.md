# Pecan Virtual Office (3D demo)

Browser 3D office for Pecan Business Hub, Fifth Settlement, Cairo. Three.js r160 is bundled in `vendor/`, no backend, no build step, no internet needed.

## Run
Open `index.html` in a desktop browser (Chrome, Edge, Safari, Firefox). Or serve the folder:

    cd /downloads/virtual-office && python3 -m http.server 8000   # then open http://localhost:8000

## Controls
- Exterior: drag to orbit, wheel to zoom, "Cutaway" removes the roof to show the floor plan.
- Interior: click the hint to capture the mouse, then WASD move, mouse look, Shift run, Esc releases the mouse.
- Without mouse capture: drag to look, click the floor to walk there. Click a person for the side panel.
- Bottom bar jumps to a room. Minimap click teleports. Time slider changes the time of day (office hours 09:00-17:00; outside them only Karma stays at reception).
- Overheard panel and speech bubbles appear when you stand within a few metres of the two colleagues chatting in the lobby (Nour and Rana). The dialogue is Egyptian Arabic and rotates through six snippets (football, traffic, lunch, work, weekend, weather).

## Files
- `js/world.js` renderer, materials, wall and furniture helpers
- `js/building.js` rooms, furniture, exterior, lights
- `js/people.js` characters, states, animations, dialogue script (`VO.convos`), roster (`P`)
- `js/app.js` sky and time, controls, collision, HUD, side panel, minimap

## Names and roles
All people are placeholders. Edit the roster in `js/people.js` (name, role, company, state, task). States: working, on break, waiting, done. Talking to an agent is a disabled input for now.

## Next steps
Connect each person to an agent (email, Drive) behind a small backend, make the "talk" box live, move people between rooms by schedule, add a mobile touch joystick.
