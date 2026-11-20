/*
DAF TRAIL - RESIZABLE PAGE CONTENT BACKGROUND
Style reference: PolymerUnit/OverviewContentBackground.js.
Suggested starting size: 865 x 370, position x=150, y=35.
Resize freely in EasyBuilder: geometry uses actual canvas dimensions.
Title font, border and accent do not stretch when the object is resized.
Import ContentBackgroundConfig.json; edit pageTitle in the Config tab.
Keep behind all page content. No MouseArea or PLC bindings.
*/
(function (object) {
    var canvas = new Canvas();
    object.widget.add(canvas);
    var config = object.config || {};
    var title = String(config.pageTitle === undefined ? "OVERVIEW" : config.pageTitle);
    var fontSize = Number(config.titleFontSize);
    if (!isFinite(fontSize) || fontSize < 8 || fontSize > 32) { fontSize = 13; }

    function roundedRect(x, y, width, height, radius) {
        var r = Math.min(radius, width / 2, height / 2);
        canvas.beginPath();
        canvas.moveTo(x + r, y);
        canvas.lineTo(x + width - r, y);
        canvas.quadraticCurveTo(x + width, y, x + width, y + r);
        canvas.lineTo(x + width, y + height - r);
        canvas.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
        canvas.lineTo(x + r, y + height);
        canvas.quadraticCurveTo(x, y + height, x, y + height - r);
        canvas.lineTo(x, y + r);
        canvas.quadraticCurveTo(x, y, x + r, y);
        canvas.closePath();
    }
    function fitTitle(text, maximumWidth) {
        if (canvas.measureText(text).width <= maximumWidth) { return text; }
        if (canvas.measureText("...").width > maximumWidth) { return ""; }
        while (text.length && canvas.measureText(text + "...").width > maximumWidth) {
            text = text.slice(0, -1);
        }
        return text + "...";
    }
    function draw() {
        var width = canvas.width;
        var height = canvas.height;
        canvas.clearRect(0, 0, width, height);
        if (width <= 1 || height <= 1) { return; }

        canvas.fillStyle = "#F7F9FA";
        roundedRect(0.5, 0.5, width - 1, height - 1, 8);
        canvas.fill();

        // The same teal-to-grey header fade as the Polymer overview.
        var fadeEnd = Math.min(420, width - 8);
        var bandHeight = Math.min(Math.max(34, fontSize + 20), height - 2);
        var x;
        for (x = 8; x < fadeEnd; x += 3) {
            var ratio = (x - 8) / Math.max(1, fadeEnd - 8);
            var red = Math.round(221 + 26 * ratio);
            var green = Math.round(244 + 5 * ratio);
            var blue = Math.round(240 + 10 * ratio);
            canvas.fillStyle = "rgb(" + red + "," + green + "," + blue + ")";
            canvas.fillRect(x, 1, Math.min(3, fadeEnd - x), bandHeight);
        }

        if (title && width >= 48 && height >= fontSize + 12) {
            var titleY = (bandHeight + 1) / 2;
            var markerHeight = Math.min(18, bandHeight - 8);
            canvas.fillStyle = "#0F9D8A";
            canvas.fillRect(10, titleY - markerHeight / 2, 4, markerHeight);
            canvas.fillStyle = "#2B3A43";
            canvas.font = "bold " + fontSize + "px Arial";
            canvas.textAlign = "left";
            canvas.textBaseline = "middle";
            canvas.fillText(fitTitle(title, width - 34), 22, titleY);
        }

        canvas.strokeStyle = "#DCE4EA";
        canvas.lineWidth = 1;
        roundedRect(0.5, 0.5, width - 1, height - 1, 8);
        canvas.stroke();
    }
    draw();
})(this);
