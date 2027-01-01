# pjx-2d-platforming-sandbox

A browser-based sandbox for tight, agile 2D platforming: a tunable player controller, and a fast level editor for building rooms to move around in. The editor comes next; for now there is one room.

## Run it

```
npm install
npm run dev
```

Then open the address it prints. Press any button on an Xbox controller to wake it up.

## Controls

| | Controller | Keyboard |
|---|---|---|
| Move | Left stick or D-pad | Arrows, or A and D |
| Jump, double jump, wall jump | A or X | Space, Up, W, J or Z |
| Slide down a wall | Push into it | Push into it |
| Cling to a wall | Hold either trigger | Hold K or X |
| Previous / next preset | Bumpers | Pick it in the panel |
| Back to the start | View | R |
| Show or hide the tuning panel | Menu | T |

## Tuning

Sliders take effect at once and are remembered in this browser. "Save as" keeps them as a preset, and "Export" writes a
file that "Import" reads on another computer.
