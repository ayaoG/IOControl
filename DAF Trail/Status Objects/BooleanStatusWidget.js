/*
DAF TRAIL - BOOLEAN STATUS INDICATOR
Suggested size 200 x 30. Uses actual dimensions without stretching text.
Config: statusName, onText, offText, onColour (green/red/orange), invertSignal, statusSub.
Read-only: bind statusSub to one BOOL/Bit, length 1. No write address needed.
Includes startup read and automatic read recovery after communication errors.
*/
(function (object) {
    var canvas = new Canvas();
    object.widget.add(canvas);
    var config = object.config || {};
    var value = null;
    var revision = 0;
    var retryTimer = null;
    var reading = false;
    var palettes = {
        green: { on: "#2E9B69", soft: "#DDF3E8" },
        red: { on: "#D94C4C", soft: "#FBE7E7" },
        orange: { on: "#C87514", soft: "#FFF0DB" }
    };
    var palette = palettes[String(config.onColour || "green").toLowerCase()] || palettes.green;
    var statusName = String(config.statusName === undefined ? "STATUS" : config.statusName);
    var onText = String(config.onText === undefined ? "ON" : config.onText);
    var offText = String(config.offText === undefined ? "OFF" : config.offText);

    function bit(input) {
        if (input === true || input === 1 || input === "1") { return true; }
        if (input === false || input === 0 || input === "0") { return false; }
        return null;
    }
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
    function fit(text, width) {
        if (width <= 0) { return ""; }
        if (canvas.measureText(text).width <= width) { return text; }
        if (canvas.measureText("...").width > width) { return ""; }
        while (text.length && canvas.measureText(text + "...").width > width) { text = text.slice(0, -1); }
        return text + "...";
    }
    function draw() {
        var width = canvas.width;
        var height = canvas.height;
        canvas.clearRect(0, 0, width, height);
        if (width <= 2 || height <= 2) { return; }
        canvas.fillStyle = "#FFFFFF";
        roundedRect(1, 1, width - 2, height - 2, 6);
        canvas.fill();
        canvas.strokeStyle = "#DCE4EA";
        canvas.lineWidth = 1;
        canvas.stroke();
        if (width < 80 || height < 24) { return; }
        var active = value === null ? "#9AA7AE" : value ? palette.on : "#7D8A91";
        var soft = value === null ? "#EFF2F4" : value ? palette.soft : "#E8ECEF";
        var middle = height / 2;
        var pillX = width - 58;
        canvas.fillStyle = active;
        canvas.beginPath();
        canvas.arc(13, middle, 3.5, 0, Math.PI * 2);
        canvas.fill();
        canvas.font = "bold 9px Arial";
        canvas.textBaseline = "middle";
        canvas.textAlign = "left";
        canvas.fillStyle = "#71808A";
        canvas.fillText(fit(statusName, pillX - 30), 24, middle);
        canvas.fillStyle = soft;
        roundedRect(pillX, middle - 10, 48, 20, 10);
        canvas.fill();
        canvas.fillStyle = active;
        canvas.textAlign = "center";
        canvas.fillText(fit(value === null ? "---" : value ? onText : offText, 40), pillX + 24, middle);
    }
    function retry() {
        if (retryTimer !== null) { return; }
        retryTimer = setTimeout(function () {
            retryTimer = null;
            if (reading) { retry(); return; }
            readCurrent();
        }, 1000);
    }
    function receive(error, data) {
        if (!error && (!data || !data.values || !data.values.length)) { return; }
        value = error ? null : bit(data.values[0]);
        if (value !== null && config.invertSignal === true) { value = !value; }
        if (!error) { revision++; }
        if (error) {
            console.log("Boolean status read error:", error.message || String(error));
            retry();
        } else if (value !== null && retryTimer !== null) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
        draw();
    }
    function readCurrent() {
        var address = config.statusSub && config.statusSub.address;
        if (!address || typeof address === "string" || reading) { return; }
        var beforeRead = revision;
        var settled = false;
        reading = true;
        var timeout = setTimeout(function () { complete(new Error("Read timeout")); }, 5000);
        function complete(error, data) {
            if (settled) { return; }
            settled = true;
            clearTimeout(timeout);
            reading = false;
            if (revision !== beforeRead) { return; }
            if (!error && (!data || !data.values || !data.values.length)) { error = new Error("Empty status read response"); }
            receive(error, data);
        }
        try { driver.getData(address, 1, complete); }
        catch (error) { complete(error); }
    }
    if (config.statusSub && typeof config.statusSub.onResponse === "function") {
        config.statusSub.onResponse(receive);
        if (config.statusSub.latestData) { receive(null, config.statusSub.latestData); }
        if (value === null) { readCurrent(); }
    }
    draw();
})(this);
