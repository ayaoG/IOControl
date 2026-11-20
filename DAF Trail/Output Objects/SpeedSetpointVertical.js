/*
DAF TRAIL - VERTICAL SPEED SETPOINT IN Hz (suggested 112 x 124)
Draws at actual object size, without scaling or stretching text.
At suggested size: +/- buttons are 92 x 24; reading is 92 x 40.
Independent +/- control. Native Numeric Input overlay at
relative x=10, y=52, width=92, height=40, above this object.
Overlay position must follow object dimensions; see README.
Value field is blank by default. Set nativeInputOverlay=false to draw a value.
speedSub reads the speed SETPOINT, not actual motor speed.
Supplied config uses REAL Hz: rawPerHz=1, integerRaw=false.
For integer tenths-Hz tags instead, rawPerHz=10 means raw 250 = 25.0 Hz.
*/
(function (object) {
    var config = object.config || {};
    var canvas = new Canvas();
    var touch = new MouseArea();
    object.widget.add(canvas);
    object.widget.add(touch);
    var hz = null;
    var manual = null;
    var pending = false;
    var revision = 0;
    var message = "";
    var retryTimers = [null, null];
    var activeReads = [0, 0];
    var manualRevision = 0;
    function retryRead(isManual) {
        var index = isManual ? 1 : 0;
        if (retryTimers[index] !== null) { return; }
        retryTimers[index] = setTimeout(function () {
            retryTimers[index] = null;
            if (activeReads[index] > 0) { retryRead(isManual); return; }
            readCurrent(null, isManual);
        }, 1000);
    }
    function number(value) {
        if (value === null || value === undefined || typeof value === "boolean" || value === "") { return null; }
        var result = Number(value);
        return isFinite(result) ? result : null;
    }
    var minimum = number(config.minimumHz);
    var maximum = number(config.maximumHz);
    var step = number(config.stepHz);
    var scale = number(config.rawPerHz);
    var decimals = number(config.decimalPlaces);
    var valid = minimum !== null && maximum !== null && minimum >= 0 && maximum > minimum &&
        step !== null && step > 0 && scale !== null && scale > 0 &&
        decimals !== null && decimals >= 0 && decimals <= 3 && Math.floor(decimals) === decimals;
    if (valid && config.integerRaw !== false) {
        valid = Math.abs(step * scale - Math.round(step * scale)) < 0.000001 &&
            Math.abs(minimum * scale - Math.round(minimum * scale)) < 0.000001 &&
            Math.abs(maximum * scale - Math.round(maximum * scale)) < 0.000001;
    }
    function enabled() {
        return valid && hz !== null && !pending && config.speedWrite &&
            typeof config.speedWrite !== "string" &&
            (config.requireManual !== true || manual === 1);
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
    function layout() {
        var width = canvas.width;
        var height = canvas.height;
        var available = Math.max(0, height - 28);
        var buttonHeight = Math.min(24, available / 4);
        var fieldHeight = Math.min(40, available - buttonHeight * 2);
        var gap = (available - buttonHeight * 2 - fieldHeight) / 2;
        return {
            width: width, height: height, x: 10, controlWidth: Math.max(0, width - 20),
            top: 24, buttonHeight: buttonHeight,
            fieldY: 24 + buttonHeight + gap, fieldHeight: fieldHeight,
            bottom: height - 4 - buttonHeight,
            usable: width >= 80 && height >= 100
        };
    }
    function box(x, y, width, height, fill) {
        canvas.fillStyle = fill;
        roundedRect(x, y, width, height, 5);
        canvas.fill();
        canvas.strokeStyle = "#DCE4EA";
        canvas.lineWidth = 1;
        canvas.stroke();
    }
    function text(value, x, y, size, align, width) {
        canvas.fillStyle = "#71808A";
        canvas.font = "bold " + size + "px Arial";
        canvas.textAlign = align;
        canvas.textBaseline = "middle";
        var output = String(value);
        while (output.length && canvas.measureText(output).width > width) { output = output.slice(0, -1); }
        canvas.fillText(output, x, y);
    }
    function draw() {
        canvas.clearRect(0, 0, canvas.width, canvas.height);
        if (canvas.width <= 0 || canvas.height <= 0) { return; }
        var geometry = layout();
        canvas.fillStyle = "#FFFFFF";
        roundedRect(0.5, 0.5, geometry.width - 1, geometry.height - 1, 6);
        canvas.fill();
        canvas.strokeStyle = "#DCE4EA";
        canvas.lineWidth = 1;
        canvas.stroke();
        if (!geometry.usable) {
            text("RESIZE", geometry.width / 2, geometry.height / 2, 11, "center", Math.max(0, geometry.width - 8));
            return;
        }
        var centre = geometry.width / 2;
        var status = !valid ? "CHECK LIMITS" : message || (pending ? "WRITING..." : hz === null ?
            "NO DATA" : config.requireManual === true && manual !== 1 ? "MANUAL REQUIRED" : "Hz");
        text(status === "Hz" ? (config.label || "SET SPEED") + " (Hz)" : status, centre, 12, status === "Hz" ? 11 : 9, "center", geometry.width - 8);
        var fill = enabled() ? "#DDF4F0" : "#EFF2F4";
        box(geometry.x, geometry.top, geometry.controlWidth, geometry.buttonHeight, fill);
        box(geometry.x, geometry.fieldY, geometry.controlWidth, geometry.fieldHeight, "#F7F9FA");
        box(geometry.x, geometry.bottom, geometry.controlWidth, geometry.buttonHeight, fill);
        var buttonFont = Math.min(20, geometry.buttonHeight - 4);
        text("+", centre, geometry.top + geometry.buttonHeight / 2, buttonFont, "center", geometry.controlWidth - 8);
        text("-", centre, geometry.bottom + geometry.buttonHeight / 2, buttonFont, "center", geometry.controlWidth - 8);
        if (config.nativeInputOverlay === false) {
            text(hz === null ? "---" : hz.toFixed(decimals === null ? 1 : decimals), centre,
                geometry.fieldY + geometry.fieldHeight / 2, 17, "center", geometry.controlWidth - 8);
        }
    }
    function direction(event) {
        if (!event || canvas.width <= 0 || canvas.height <= 0) { return 0; }
        var geometry = layout();
        if (!geometry.usable || event.x < geometry.x || event.x > geometry.x + geometry.controlWidth) { return 0; }
        return event.y >= geometry.top && event.y <= geometry.top + geometry.buttonHeight ? 1 :
            event.y >= geometry.bottom && event.y <= geometry.bottom + geometry.buttonHeight ? -1 : 0;
    }
    function receive(error, data, isManual) {
        if (!error && (!data || !data.values || !data.values.length)) { return; }
        if (isManual) {
            var bit = !error ? data.values[0] : null;
            manual = bit === true || bit === 1 || bit === "1" ? 1 :
                bit === false || bit === 0 || bit === "0" ? 0 : null;
            if (!error) { manualRevision++; }
        } else {
            var raw = !error ? number(data.values[0]) : null;
            var value = valid && raw !== null ? raw / scale : null;
            hz = value !== null && value >= minimum && value <= maximum ? value : null;
            if (!error) { revision++; }
            message = error ? "READ FAILED" : "";
        }
        var index = isManual ? 1 : 0;
        if (error) { retryRead(isManual); }
        else if ((isManual ? manual !== null : hz !== null) && retryTimers[index] !== null) {
            clearTimeout(retryTimers[index]);
            retryTimers[index] = null;
        }
        if (error) { console.log("Speed read error:", error.message || String(error)); }
        draw();
    }
    function readCurrent(done, isManual) {
        var index = isManual ? 1 : 0;
        var beforeRead = isManual ? manualRevision : revision;
        var subscription = isManual ? config.manualActiveSub : config.speedSub;
        var address = subscription && subscription.address || (!isManual && config.speedWrite);
        var settled = false;
        var timeout = null;
        function complete(error, data) {
            if (settled) { return; }
            settled = true;
            if (timeout !== null) { clearTimeout(timeout); }
            activeReads[index]--;
            if ((isManual ? manualRevision : revision) === beforeRead) {
                if (!error && (!data || !data.values || !data.values.length)) {
                    error = new Error("Empty speed read response");
                }
                receive(error, data, isManual);
            }
            if (done) { done(); }
        }
        if (!address || typeof address === "string") { if (done) { done(); } return; }
        activeReads[index]++;
        timeout = setTimeout(function () { complete(new Error("Read timeout")); }, 5000);
        try { driver.getData(address, 1, complete); }
        catch (error) { complete(error); }
    }
    touch.on("click", function (event) {
        var change = direction(event);
        if (!change || !enabled()) { return; }
        var next = Math.max(minimum, Math.min(maximum, hz + change * step));
        if (next === hz) { return; }
        var raw = next * scale;
        raw = config.integerRaw === false ? Number(raw.toFixed(6)) : Math.round(raw);
        var beforeWrite = revision;
        pending = true;
        message = "";
        draw();
        function complete(error) {
            if (writeSettled) { return; }
            writeSettled = true;
            clearTimeout(writeTimeout);
            if (error) {
                pending = false;
                hz = null;
                message = "WRITE FAILED";
                retryRead(false);
                console.log("Speed write error:", error.message || String(error));
                draw();
                return;
            }
            if (revision === beforeWrite) {
                readCurrent(function () { pending = false; draw(); });
            } else { pending = false; draw(); }
        }
        var writeSettled = false;
        var writeTimeout = setTimeout(function () { complete(new Error("Write timeout")); }, 5000);
        try { driver.setData(config.speedWrite, raw, complete); }
        catch (error) { complete(error); }
    });
    if (config.speedSub && typeof config.speedSub.onResponse === "function") {
        config.speedSub.onResponse(function (error, data) {
            receive(error, data);
        });
        if (config.speedSub.latestData) { receive(null, config.speedSub.latestData); }
    }
    if (config.requireManual === true && config.manualActiveSub && typeof config.manualActiveSub.onResponse === "function") {
        config.manualActiveSub.onResponse(function (error, data) {
            receive(error, data, true);
        });
        if (config.manualActiveSub.latestData) { receive(null, config.manualActiveSub.latestData, true); }
        if (manual === null) { readCurrent(null, true); }
    }
    if (hz === null) { readCurrent(); }
    draw();
})(this);
