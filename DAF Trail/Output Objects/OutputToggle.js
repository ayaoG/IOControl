/*
DAF TRAIL - ONE MAINTAINED OUTPUT SWITCH (112 x 68)
Label/status above switch; 4 px bottom padding. Switch remains 84 x 40.
Use with OnOffToggleConfig.json OR ForceManualSwitchConfig.json.
Duplicate this JS Object and configure each instance independently.
stateEncoding="uintBits": stateSub reads UINT status, bit 0=ON, bit 1=error.
stateEncoding="boolean": stateSub reads the maintained command/request bit.
In uintBits mode the separate writeAddress is read before toggling its 0/1 command.
writeAddress receives 0 or 1; manualActiveSub is PLC accepted manual mode.
No pulses, no automatic start, no automatic command reset on mode changes.
*/
(function (object) {
    var config = object.config || {};
    var canvas = new Canvas();
    var touch = new MouseArea();
    object.widget.add(canvas);
    object.widget.add(touch);
    var state = null;
    var fault = false;
    var uintState = config.stateEncoding === "uintBits";
    var manual = null;
    var pending = false;
    var pressed = false;
    var message = "";
    var revision = 0;
    var requireManual = config.requireManual === true;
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

    function bit(value) {
        if (value === true || value === 1 || value === "1") { return 1; }
        if (value === false || value === 0 || value === "0") { return 0; }
        return null;
    }
    function usableAddress() {
        return config.writeAddress && typeof config.writeAddress !== "string";
    }
    function decodeState(input) {
        fault = false;
        if (!uintState) { return bit(input); }
        if (input === null || input === undefined || input === "" || typeof input === "boolean") { return null; }
        var word = Number(input);
        if (!isFinite(word) || word < 0 || word > 65535 || Math.floor(word) !== word) { return null; }
        fault = (word & 2) !== 0;
        return (word & 1) !== 0 ? 1 : 0;
    }
    function enabled() {
        return state !== null && !pending && usableAddress() &&
            (!requireManual || manual === 1);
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
    function box(x, y, width, height, fill, border) {
        canvas.fillStyle = fill;
        roundedRect(x, y, width, height, 5);
        canvas.fill();
        canvas.strokeStyle = border;
        canvas.lineWidth = 1;
        canvas.stroke();
    }
    function text(value, x, y, size, colour, align, maxWidth) {
        canvas.fillStyle = colour;
        canvas.font = "bold " + size + "px Arial";
        canvas.textAlign = align;
        canvas.textBaseline = "middle";
        var output = String(value);
        while (output.length > 0 && canvas.measureText(output).width > maxWidth) {
            output = output.substring(0, output.length - 1);
        }
        canvas.fillText(output, x, y);
    }
    function draw() {
        canvas.clearRect(0, 0, canvas.width, canvas.height);
        if (canvas.width <= 0 || canvas.height <= 0) { return; }
        canvas.save();
        canvas.scale(canvas.width / 112, canvas.height / 68);
        box(0.5, 0.5, 111, 67, "#FFFFFF", "#DCE4EA");
        var status = message || (pending ? "WRITING..." : state === null ? "NO DATA" :
            requireManual && manual !== 1 ? "MANUAL REQUIRED" : "");
        text(status || config.label || "OUTPUT", 56, 12, status ? 9 : 11, "#71808A", "center", 104);
        var showFault = state !== null && fault;
        var fill = showFault ? "#FBE7E7" : !enabled() ? "#EFF2F4" : pressed ? "#E8EEEF" :
            state === 1 ? "#DDF4F0" : "#F7F9FA";
        box(14, 24, 84, 40, fill, showFault ? "#D94C4C" : state === 1 ? "#0F9D8A" : "#DCE4EA");
        var label = state === null ? "---" : showFault ? (config.errorText || "ERROR") : state === 1 ?
            (config.onText || "ON") : (config.offText || "OFF");
        text(label, 56, 44, 12, showFault ? "#D94C4C" : enabled() ? "#0F9D8A" : "#71808A", "center", 74);
        canvas.restore();
    }
    function inside(event) {
        if (!event || canvas.width <= 0 || canvas.height <= 0) { return false; }
        var x = event.x * 112 / canvas.width;
        var y = event.y * 68 / canvas.height;
        return x >= 14 && x <= 98 && y >= 24 && y <= 64;
    }
    function receive(error, data, isManual) {
        // Empty notifications are not evidence that a previous value was lost.
        if (!error && (!data || !data.values || !data.values.length)) { return; }
        var value = !error ? (isManual ? bit(data.values[0]) : decodeState(data.values[0])) : null;
        if (isManual) { manual = value; if (!error) { manualRevision++; } }
        else {
            state = value;
            if (!error) { revision++; }
            if (!error) { message = ""; }
        }
        if (error) {
            if (!isManual) { message = "READ FAILED"; }
            console.log("Output read error:", error.message || String(error));
        }
        var index = isManual ? 1 : 0;
        if (error) { retryRead(isManual); }
        else if (value !== null && retryTimers[index] !== null) {
            clearTimeout(retryTimers[index]);
            retryTimers[index] = null;
        }
        pressed = false;
        draw();
    }
    function readCurrent(done, isManual) {
        var index = isManual ? 1 : 0;
        var beforeRead = isManual ? manualRevision : revision;
        var subscription = isManual ? config.manualActiveSub : config.stateSub;
        var address = subscription && subscription.address || (!isManual && !uintState && config.writeAddress);
        var settled = false;
        var timeout = null;
        function complete(error, data) {
            if (settled) { return; }
            settled = true;
            if (timeout !== null) { clearTimeout(timeout); }
            activeReads[index]--;
            // A newer subscription response takes precedence over an older read.
            if ((isManual ? manualRevision : revision) === beforeRead) {
                if (!error && (!data || !data.values || !data.values.length)) {
                    error = new Error("Empty output read response");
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
    function subscribe(subscription, isManual) {
        if (!subscription || typeof subscription.onResponse !== "function") { return; }
        subscription.onResponse(function (error, data) {
            receive(error, data, isManual);
        });
        if (subscription.latestData) { receive(null, subscription.latestData, isManual); }
    }
    touch.on("mousedown", function (event) { pressed = enabled() && inside(event); draw(); });
    touch.on("mouseup", function () { pressed = false; draw(); });
    function writeCommand(requested) {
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
                state = null;
                message = "WRITE FAILED";
                retryRead(false);
                console.log("Output write error:", error.message || String(error));
                draw();
                return;
            }
            // Preserve the displayed value while explicitly reading back.
            // A value-change subscription may not send another notification.
            if (revision === beforeWrite) {
                readCurrent(function () { pending = false; draw(); });
            } else { pending = false; draw(); }
        }
        var writeSettled = false;
        var writeTimeout = setTimeout(function () { complete(new Error("Write timeout")); }, 5000);
        try { driver.setData(config.writeAddress, requested, complete); }
        catch (error) { complete(error); }
    }
    touch.on("click", function (event) {
        pressed = false;
        if (!enabled() || !inside(event)) { draw(); return; }
        if (!uintState) { writeCommand(state === 1 ? 0 : 1); return; }
        // Status bits can differ from the maintained run command during a fault.
        // Read the command itself so the next click can always clear a latched ON.
        pending = true;
        message = "";
        draw();
        var settled = false;
        var timeout = setTimeout(function () { complete(new Error("Command read timeout")); }, 5000);
        function complete(error, data) {
            if (settled) { return; }
            settled = true;
            clearTimeout(timeout);
            var command = !error && data && data.values && data.values.length ? bit(data.values[0]) : null;
            if (error || command === null) {
                pending = false;
                state = null;
                message = "READ FAILED";
                retryRead(false);
                console.log("Output command read error:", error ? error.message || String(error) : "Expected 0 or 1");
                draw();
                return;
            }
            if (state === null || requireManual && manual !== 1) { pending = false; draw(); return; }
            writeCommand(command === 1 ? 0 : 1);
        }
        try { driver.getData(config.writeAddress, 1, complete); }
        catch (error) { complete(error); }
    });
    subscribe(config.stateSub, false);
    if (requireManual) { subscribe(config.manualActiveSub, true); }
    if (requireManual && manual === null) { readCurrent(null, true); }
    if (state === null) { readCurrent(); }
    draw();
})(this);
