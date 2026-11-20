# DAF Trail - separate HMI objects

Navigation starts with two independent Weintek EasyBuilder Pro JS Object types:

| Script | Purpose | Suggested size |
| --- | --- | --- |
| `NavigationBackPane.js` | Background pane and right border only | 150 x 530 |
| `NavigationButton.js` | One page button, with its own label, icon and destination | 134 x 58 |

The starting style matches the Polymer light theme. Each object contains its own
drawing code and has no dependency on another script. There is no page array or
fixed button count in either script. The named JSON files below configure separate
instances of the same button script; they are not combined navigation objects.

## Build the navigation

1. Add a JS Object for the back pane, paste `NavigationBackPane.js` into its
   JavaScript editor, and import `NavigationBackPaneConfig.json` through
   **Config > Template**. For a 1024 x 600 screen, start at x 0, y 35 with
   size 150 x 530. Send it behind the buttons in the object order.
2. Add another JS Object for ONE button. Paste `NavigationButton.js` and import
   `NavigationButtonConfig.json` (or one of the named example configs).
   Start at x 8, y 45 with size 134 x 58.
3. In that button's Config tab, set `buttonText` to your displayed name,
   `targetWindow` to your actual EasyBuilder base-window number, and `icon` to
   the desired symbol. Name the object in EasyBuilder too, for example
   `Nav_Overview`, so it is easy to find later.
4. The supplied configs set `navigationWrite` to **Local HMI LW-100** for
   page requests, and `activePageSub` to **Local HMI LW-9050** for the actual
   current base-window number. Check these two bindings after template import.
   Use these same bindings for every button.
5. Copy and paste the button object for each extra page. Change only its name,
   `buttonText`, `targetWindow`, optional `icon`, and screen position. You do
   not need to edit JavaScript or change the back pane.

Each button writes its `targetWindow` value to LW-100 on click. Your HMI
window-change setup uses LW-100 to open the requested page. Each button compares
the value read from LW-9050 with its own `targetWindow` to decide whether to
highlight. For example, when LW-9050 is 11, the button targeting window 11 is
selected. The scripts do not write to LW-9050.

## Starter button instances

These labels and window numbers are examples, not an established DAF page map.
All rows use `NavigationButton.js`. Import the indicated config for each instance.
Coordinates are absolute screen positions with the pane placed at x 0, y 35.

| Suggested object name | Config file | Label | Target window | Position | Size |
| --- | --- | --- | ---: | --- | --- |
| `Nav_Overview` | `NavigationButtonOverviewConfig.json` | OVERVIEW | 10 | 8, 45 | 134 x 58 |
| `Nav_DAFControl` | `NavigationButtonDAFControlConfig.json` | DAF CONTROL | 11 | 8, 110 | 134 x 58 |
| `Nav_Setpoints` | `NavigationButtonSetpointsConfig.json` | SETPOINTS | 12 | 8, 175 | 134 x 58 |
| `Nav_Trends` | `NavigationButtonTrendsConfig.json` | TRENDS | 13 | 8, 240 | 134 x 58 |
| `Nav_Alarms` | `NavigationButtonAlarmsConfig.json` | ALARMS | 14 | 8, 305 | 134 x 58 |
| `Nav_Settings` | `NavigationButtonSettingsConfig.json` | SETTINGS | 15 | 8, 370 | 134 x 58 |

To add a seventh button, duplicate any button, place it at x 8, y 435, then
set its label and destination. The next free row is y 500. For more space,
resize/reposition the pane and individual buttons in EasyBuilder.

## Button settings

| Config field | Meaning |
| --- | --- |
| `buttonText` | Text displayed on this button only; accepts mixed case |
| `targetWindow` | Nonnegative integer destination base-window number |
| `icon` | `none`, `overview`, `process`, `setpoint`, `trend`, `alarm`, or `settings` |
| `fontSize` | Font size in design pixels, from 8 to 24; default 11 |
| `currentPage` | Initial actual containing window; default -1 means no initial selection |
| `navigationWrite` | Local HMI LW-100; receives this button's destination on click |
| `activePageSub` | Local HMI LW-9050; actual current base-window number |
| `surfaceColour` | Normal button fill |
| `textColour` | Normal text and icon colour |
| `lineColour` | Normal border colour |
| `accentColour` | Selected text, icon, border and left marker colour |
| `activeColour` | Selected fill |
| `pressedColour` | Fill while pressed |

For text-only buttons, set `icon` to `none`; the label is then centred. Longer
labels shrink down to 8 px and fit within the available text width. Buttons scale
to the object dimensions; keep the suggested proportions for consistent text.

All buttons independently follow `activePageSub`. Clicking requests a page;
the selected highlight changes when actual page feedback arrives. Until then,
`currentPage` supplies an optional initial selection. If you use it on window 10,
set `currentPage` to 10 on EVERY button on that window, even buttons targeting
other windows. For a common window reused across pages, leave it at -1 and use
actual page feedback. Without feedback, only the configured initial selection is
available; clicks do not guess that a page change succeeded.

The pane has just `backgroundColour` and `lineColour`. It has no MouseArea and
does not perform navigation. Keep it behind the button objects.

## Check in EasyBuilder

The scripts follow the Canvas, MouseArea, driver.setData and subscription patterns
used by the existing Polymer and Ozone objects. Validate with your project in
EasyBuilder simulation and on the target HMI:

- Each button opens its configured window through your window-change setup.
- Exactly the button matching actual page feedback is highlighted, including
  when another control changes the window.
- Duplicating a button and changing its label/destination creates a new page
  link without changing the other navigation objects.
