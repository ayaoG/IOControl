/* DAF TRAIL - DYNAMIC EQUIPMENT BACK PANE. Suggested size 240 x 220.
   Draws at actual dimensions. Title stays at titleFontSize (default 12 px),
   wraps to two lines where space permits, then uses an ellipsis if needed.
   No touch or PLC bindings. */
(function (object) {
    var canvas = new Canvas();
    object.widget.add(canvas);
    var config = object.config || {};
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
    var width = canvas.width;
    var height = canvas.height;
    canvas.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) { return; }
    canvas.fillStyle = "#F7F9FA";
    roundedRect(0.5, 0.5, Math.max(0, width - 1), Math.max(0, height - 1), 6);
    canvas.fill();
    canvas.strokeStyle = "#DCE4EA";
    canvas.lineWidth = 1;
    canvas.stroke();
    var fontSize = Number(config.titleFontSize);
    if (!isFinite(fontSize) || fontSize < 8 || fontSize > 32) { fontSize = 12; }
    var availableWidth = Math.max(0, width - 28);
    if (height < fontSize + 12 || availableWidth < 12) { return; }
    canvas.fillStyle = "#0F9D8A";
    canvas.fillRect(8, 8, 4, fontSize + 2);
    canvas.fillStyle = "#2B3A43";
    canvas.font = "bold " + fontSize + "px Arial";
    canvas.textAlign = "left";
    canvas.textBaseline = "middle";
    function fit(value) {
        if (canvas.measureText(value).width <= availableWidth) { return value; }
        if (canvas.measureText("...").width > availableWidth) { return ""; }
        while (value.length && canvas.measureText(value + "...").width > availableWidth) { value = value.slice(0, -1); }
        return value + "...";
    }
    var title = String(config.equipmentName || "PUMP / MOTOR").replace(/\s+/g, " ");
    var lineHeight = fontSize + 4;
    var firstY = 8 + fontSize / 2;
    if (canvas.measureText(title).width <= availableWidth || height < lineHeight * 2 + 16) {
        canvas.fillText(fit(title), 20, firstY);
        return;
    }
    var words = title.split(" ");
    var first = words.shift() || "";
    while (words.length && canvas.measureText(first + " " + words[0]).width <= availableWidth) {
        first += " " + words.shift();
    }
    canvas.fillText(fit(first), 20, firstY);
    if (words.length) { canvas.fillText(fit(words.join(" ")), 20, firstY + lineHeight); }
})(this);
