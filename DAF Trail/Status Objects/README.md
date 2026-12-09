# Boolean status widget

`BooleanStatusWidget.js` uses the Polymer widget style: indicator dot, status
name and ON/OFF pill. Suggested size **200 x 30**. It draws at the actual object
size without stretching text. Long labels end with an ellipsis. Minimum useful
size is 80 x 24; keep at least 200 px width for longer names.

1. Add a JS Object and paste `BooleanStatusWidget.js` into Source Code.
2. Import `BooleanStatusWidgetConfig.json` through **Config > Template**.
3. Change `statusName`, `onText`, `offText`, `onColour`, and `invertSignal` in Config.
4. Assign `statusSub` to your existing PLC **BOOL/Bit**, subscription length **1**.
   The encoded Local HMI address in the template is a placeholder: select your
   actual PLC device, address and Bit format in EasyBuilder.

| `onColour` | Suggested use | TRUE / 1 | FALSE / 0 |
| --- | --- | --- | --- |
| `green` | Running or healthy | Green dot, text and soft pill fill | Grey |
| `red` | Fault or trip | Red dot, text and soft pill fill | Grey |
| `orange` | Warning or attention | Orange dot, text and soft pill fill | Grey |

For example, configure `statusName=Motor fault`, `onText=FAULT`,
`offText=OK`, `onColour=red`. Copy the widget to add more independent statuses.
Each copy uses its own subscription and colour; no JavaScript editing is needed.

Set the Boolean Config field **`invertSignal=true`** to reverse the displayed
state. The default `false` keeps normal operation:

| PLC signal | Normal (`false`) | Inverted (`true`) |
| --- | --- | --- |
| 0 / FALSE | OFF text, grey | ON text, selected ON colour |
| 1 / TRUE | ON text, selected ON colour | OFF text, grey |

The selected ON colour and custom ON/OFF text follow the displayed state after
inversion. Unknown/invalid data and read errors remain grey `---`; they are never
inverted into ON. The PLC signal is not changed. For an existing EasyBuilder
object, paste the updated script and add a **Boolean** Config value named
`invertSignal`, or import the updated template and restore your PLC binding.

This object only reads; touching it never changes the PLC value. Missing,
invalid or failed reads show a grey `---`, rather than indicating OFF. Valid
feedback restores the indicator. The object uses cached data or an initial read,
then retries read errors at one-second intervals, with a five-second read timeout.
Recovery does not require the PLC Boolean to change value. There are no write
bindings or MouseArea objects.
