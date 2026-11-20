# Resizable page content background

`ContentBackground.js` matches the Polymer overview style: light-grey background,
rounded outline, teal header fade, left accent bar and page title.

1. Add a JS Object and paste `ContentBackground.js` into Source Code.
2. Import `ContentBackgroundConfig.json` through **Config > Template**.
3. Edit **`pageTitle`** in Config, for example `OVERVIEW`, `PUMPS` or `SETPOINTS`.
4. Start at x 150, y 35, size 865 x 370, or position and resize it to suit your
   content area. Send it behind all other content objects.

The drawing uses the actual object width and height. Resizing changes the panel
dimensions without stretching the title, border or accent. `titleFontSize`
defaults to 13 px and accepts 8 to 32 px. A title that cannot fit the available
width ends with an ellipsis; its letters are not squeezed. On very small panels
the title is omitted. Set `pageTitle` to an empty string for no title/accent.

Copy the object for other pages and change only its Config title. It has no
navigation, touch area, subscriptions or PLC address bindings.
