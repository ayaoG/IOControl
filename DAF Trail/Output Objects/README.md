# Pump and motor output objects

Build each equipment panel from independent objects. There are three JS object
types and four suggested instances. `OutputToggle.js` is reused for both switches;
the Config template defines each switch's label, tags and mode requirement.
There are no shared JavaScript files to import. Local function scopes keep copied
instances independent.

## Starter layout

Positions are relative to the equipment panel's upper-left corner. For example,
place a pane at x 170, y 80, then the force-manual switch at x 174, y 112.

| Instance | Script | Config template | Relative position | Size |
| --- | --- | --- | --- | --- |
| Equipment pane/title | `OutputBackPane.js` | `OutputBackPaneConfig.json` | 0, 0 | 240 x 188 |
| Force manual switch | `OutputToggle.js` | `ForceManualSwitchConfig.json` | 4, 32 | 112 x 68 |
| On/off toggle | `OutputToggle.js` | `OnOffToggleConfig.json` | 124, 32 | 112 x 68 |
| Speed setpoint | `SpeedSetpoint.js` | `SpeedSetpointConfig.json` | 20, 108 | 200 x 68 |

Labels sit above the controls. During a write, read error or missing data, the
status message temporarily replaces the label so no empty footer is needed.
Each control has 4 px below its bottom button. Panels and controls have subtle
rounded corners (5-6 px). The two switches sit
side by side, with speed underneath. Switch buttons remain **84 x 40**, +/-
buttons remain **32 x 40**, and the numeric field remains **92 x 40**.

When updating an existing EasyBuilder object, paste the new script AND resize the
object to the dimensions above. Resizing the old script alone would shrink its
buttons. Move any native Numeric Input overlay to the new position below.

Put the pane behind all controls. For a fixed-speed motor, omit the speed object.
Copy these instances for Pump 02, rename the pane using `equipmentName`, and
assign that pump's tags to its three controls. No script changes are needed.

## Dynamic back pane

`OutputBackPane.js` fills the actual EasyBuilder object dimensions. Resizing it
does not stretch the title. Title text remains 12 px, wraps to two lines when
needed, and ends with an ellipsis if it still cannot fit. Allow up to 48 px above
controls for a two-line title. Optional `titleFontSize` in Config adjusts the font
from 8 to 32 px; no new Config import is required for the default. The existing
horizontal controls keep their established dimensions; the dynamic layout applies
to the back pane and vertical speed control.

## Import and bind

Add a JS Object, paste the script in Source Code, and import the chosen JSON
through Config > Template. Set the suggested object size. All address/subscription
entries in the output templates are **Local HMI address-0 placeholders**, using
the same import format as the earlier projects. Assign every binding to the
intended PLC tag before operating the panel; they are not an allocated tag map.
Choose the correct Bit/word/REAL data format in EasyBuilder for each actual tag.
For this PLC, use **16-bit Unsigned (UINT)** for the ON/OFF status word and
its separate 0/1 `%MW` command, **BOOL/Bit** for force manual, and **32-bit Float
(REAL)** for both speed bindings. The encoded address-0 placeholders do not
define your actual PLC tags or their data formats; select those in EasyBuilder.
Do not paste the encoded JSON address strings into JavaScript: EasyBuilder must
import them into Address and Subscription objects.

`stateSub`, `writeAddress`, `speedSub` and `speedWrite` are HMI configuration
names, not PLC variables that must be added to the existing program. For a basic
Boolean switch (`stateEncoding=boolean`), point both `stateSub` (Subscription,
length 1) and `writeAddress` (Address) to the same existing PLC command tag.
The supplied ON/OFF template instead uses `stateEncoding=uintBits`: `stateSub`
reads the UINT output status and `writeAddress` points to the separate maintained
0/1 run command. Force manual uses one existing bit and speed uses one existing
numeric setpoint. These objects do
not require a separate motor feedback tag or a manual-active tag in the default
configuration. If the existing code uses separate momentary start/stop bits,
that is a different interface from the maintained toggle described here.

| Control | Binding | Assign to |
| --- | --- | --- |
| On/off | `stateSub` | UINT status word: bit 0 = ON, bit 1 = error; length 1 |
| On/off | `writeAddress` | Separate maintained run-command `%MW`: 1 = ON, 0 = OFF |
| On/off | `manualActiveSub` | Optional; needed only with `requireManual=true`, 1 = manual |
| Force manual | `stateSub` | Maintained force-manual request, 0 or 1 |
| Force manual | `writeAddress` | Same force-manual request tag |
| Speed | `speedSub` | Manual speed setpoint |
| Speed | `speedWrite` | Same manual speed setpoint tag |
| Speed | `manualActiveSub` | Optional; needed only with `requireManual=true`, 1 = manual |

## On/off and force manual

`OutputToggle.js` shows the subscribed state. Touching its switch rectangle
toggles the maintained 0/1 command. In UINT mode, it first reads the current
command at `writeAddress` and then writes its opposite. It does not toggle the
status word or use error flags to construct a command. Touching the label does
nothing. These are maintained commands, not momentary start/stop pulses.

All supplied templates use `requireManual=false`: ON/OFF and speed adjustment
are available in either auto or manual mode. Force manual is an independent
maintained request. `manualActiveSub` is unused with this setting and is omitted
from the supplied templates.

If needed later, add a Subscription named `manualActiveSub` in Config and set
`requireManual=true` on the on/off or speed control to require accepted manual
feedback of 1. Keep it false on the force-manual switch
so the operator can switch from auto to manual.

Force manual writes 1 to request manual and 0 to release the request to auto.
The PLC must implement these meanings. It is a mode request and does not override
PLC interlocks. If the PLC uses a different mode encoding or pulsed commands,
adapt the interface before using these templates.

The ON/OFF template uses `stateEncoding=uintBits` and the force-manual template
uses `stateEncoding=boolean`. For ON/OFF, bind `stateSub` to the output UINT
status word and keep `writeAddress` on the separate command tag:

| UINT value | Bit 0 | Bit 1 | Display |
| --- | --- | --- | --- |
| 0 | OFF | No error | OFF |
| 1 | ON | No error | ON, teal |
| 2 | OFF | Error | ERROR, red |
| 3 | ON | Error | ERROR, red |

Error display has priority over ON. `errorText` changes the error label. Higher
bits are ignored for display. A fault does not add a new HMI command interlock;
the PLC keeps control of its existing interlocks. A click reads and toggles the
separate run command, so a maintained ON request can be cleared even when the
status reports OFF + error. A failed/invalid command read performs no write.
The command tag must hold only 0 or 1; never point `writeAddress` at the status
word. Status readback and comms recovery use the `stateSub` address, not the
command address. Force manual continues to use the Boolean configuration.

The switches do not automatically start, stop or clear the run command when
force manual changes. Configure the PLC's manual-entry/exit behaviour for any
existing maintained command. The force-manual switch itself shows the request;
the other controls optionally use accepted manual feedback when configured to
require manual. If the PLC provides only one
maintained manual tag, it can be used for both purposes.

## Set speed in Hz

The default control leaves the numeric field blank for an EasyBuilder Numeric
Input and provides minus and plus buttons. It still reads the speed setpoint
internally for +/- adjustment. Defaults are **0 to 50 Hz**, **0.5 Hz steps**, with
one decimal place; change the limits to suit the drive and application.

| Config | Meaning |
| --- | --- |
| `minimumHz`, `maximumHz` | Allowed engineering range |
| `stepHz` | Change per button click |
| `rawPerHz` | Raw tag units per Hz; default 1 for direct REAL Hz |
| `integerRaw` | Default false for REAL Hz; true for integer-scaled tags |
| `decimalPlaces` | Display decimals, integer 0 to 3 |
| `requireManual` | Default false; allow adjustments in either mode. True requires accepted manual mode |
| `nativeInputOverlay` | Default true; blank field for a native Numeric Input. False draws the value in JS |

With the default REAL configuration, PLC value **25.0** means **25.0 Hz**;
plus writes **25.5** directly. Display the value using the overlaid native input.
The supplied config uses `rawPerHz=1` and
`integerRaw=false`; bind both speed fields using the PLC's 32-bit Float (REAL)
format, with subscription length 1 (one REAL value).
For an integer tenths-Hz tag instead, use `rawPerHz=10` and `integerRaw=true`:
raw 250 is 25.0 Hz, and plus writes raw 255 for 25.5 Hz.
For integer tags holding whole Hz, use scale 1 and a whole-Hz step. Invalid limits
or a fractional raw step for an integer tag disable adjustment. Readings outside
the configured range show NO DATA and cannot be adjusted with the +/- buttons.

## Optional direct numeric entry with EasyBuilder keypad

### Alternative vertical speed object

`SpeedSetpointVertical.js` is a second layout, **112 x 124**, matching the width
of the ON/OFF and force-manual objects. Import `SpeedSetpointVerticalConfig.json`,
or reuse your already configured speed Config with its existing PLC bindings.
The original horizontal `SpeedSetpoint.js` remains available.

The vertical order is label/status, **+**, reading, **-**. At 112 x 124, the +/-
buttons are **92 x 24** and the reading field is **92 x 40**. The script draws
at its actual size: buttons widen with the object, and text stays proportional
without being stretched. Recommended size is 112 x 124; minimum is 80 x 100.
Objects below the minimum show RESIZE and do not accept speed adjustments. REAL Hz, limits, mode settings,
readback and automatic comms recovery work the same as the horizontal version.

To try a single narrow equipment column, place force manual at relative 0, 0
(112 x 68), ON/OFF at 0, 72 (112 x 68), and vertical speed at 0, 144
(112 x 124). The controls together occupy **112 x 268**. Use a separate equipment
title above the column, or resize/reposition the optional back pane to suit.

For a native Numeric Input over the vertical reading, set
`nativeInputOverlay=true`, then position it at relative **x 10, y 52**, size
**92 x 40**, above the JS object. Use the same REAL binding and limits described
below. The horizontal overlay position is different. At other object sizes,
its width is object width minus 20. For heights of at least 124, its height stays
40 and its y position is object height / 2 minus 10. Reposition/resize the native
input separately when changing the JS object dimensions.

### Native keypad setup

The +/- buttons work entirely in JavaScript. For typing a speed directly, add
EasyBuilder's native Numeric Input, as in the Polymer widgets:

1. Set the speed object's `nativeInputOverlay=true`.
2. At design size 200 x 68, overlay the native input at x **46**, y **24**,
   width **92**, height **40**, relative to the speed object. Bring it in front.
   If the speed object is resized, scale the overlay position and size too.
3. Bind it to the **same speed setpoint tag**. Match the data format and scaling.
   For the default REAL Hz tag, use 32-bit Float with one display decimal and
   limits 0 to 50; apply no implied-decimal integer scaling.
   If using an integer tenths-Hz tag instead, display one implied decimal place
   so raw 250 is 25.0 Hz; use raw bounds 0 to 500 for engineering limits 0 to 50.
4. Enable its popup keypad and configure its own input limits. The JS limits
   apply to +/- writes; they do not constrain a separate native input.
5. Set the native input's own interlock to the same accepted-manual status if
   `requireManual=true`. The JS object's interlock does not govern native inputs.

Only clicks on the +/- rectangles write from JavaScript. The centre region
does not invoke a JS keypad or write a command.

## Feedback and checks

Unknown/invalid state feedback disables toggling; unknown manual status disables
controls that require manual. Unknown/invalid speed disables adjustment. A write
acknowledgement alone does not update the displayed command or speed. After a
successful write, the last confirmed value remains visible. If no subscription
update has arrived, the object explicitly reads back one value from the
subscription's address (or the write address if no subscription address is
available). It blocks another write until that read completes. A newer
subscription response takes precedence over an older read response.

On page startup, objects use available cached subscription data; otherwise they
request an initial read. Empty subscription notifications do not erase a known
value. Read errors show READ FAILED and disable the control until valid data
returns; write errors show WRITE FAILED. Failed reads retry automatically after
one second without requiring a subscription change or reopening the window.
Recovery stops retrying after a valid read or valid subscription response. Retry
reads wait while a previous read is in flight. A read or write callback that does
not return is timed out after five seconds; late callbacks are ignored. Recovery
only reads the current PLC value: failed or timed-out writes are never replayed.
Optional manual-mode feedback uses the same retry mechanism when enabled.
There is no startup write. These reads
use the documented [driver.getData API](https://dl.weintek.com/public/Document/JS_Object_SDK/Current/driver.html#getData).

Validate in EasyBuilder simulation with the intended tags: enter/release manual,
toggle the maintained run command, adjust speed at both limits, and verify that
two equipment instances write only to their own addresses. The scripts use the
documented [Weintek address write and subscription pattern](https://dl.weintek.com/public/Document/JS_Object_SDK/Current/tutorial-tutorial5.html).
