/*
DAF TRAIL - ONE NAVIGATION BUTTON
Weintek EasyBuilder Pro JS Object. Default size: 134 x 58.
Create ONE JS Object per button and duplicate it to add pages.
Import NavigationButtonConfig.json (or a named example) in Config > Template.

buttonText: label; targetWindow: destination base-window number.
icon: none, overview, process, setpoint, trend, alarm, settings.
currentPage: actual containing window, used until activePageSub responds.
Use -1 for no initial selection. Never set this to each button's target.
navigationWrite: Local HMI LW-100, connected to HMI window-change logic.
activePageSub: Local HMI LW-9050 actual window feedback, shared by ALL buttons.
Colours and fontSize can be changed separately on each button.
No other JS Object or shared JavaScript library is required.
*/
var canvas = new Canvas();
var mouseArea = new MouseArea();
this.widget.add(canvas);
this.widget.add(mouseArea);

var config = this.config || {};
var DESIGN_WIDTH = 134;
var DESIGN_HEIGHT = 58;
var label = String(config.buttonText === undefined ? "OVERVIEW" : config.buttonText);
var icon = String(config.icon || "none");
var targetWindow = pageNumber(config.targetWindow);
var activeWindow = pageNumber(config.currentPage);
var pressed = false;
var fontSize = Number(config.fontSize);
if (!isFinite(fontSize) || fontSize < 8 || fontSize > 24) {
    fontSize = 11;
}

function pageNumber(value) {
    if (value === undefined || value === null || value === "") {
        return -1;
    }
    var number = Number(value);
    return isFinite(number) && number >= 0 && Math.floor(number) === number
        ? number : -1;
}

function roundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function drawIcon(ctx, name, x, y) {
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (name === "overview") {
        ctx.strokeRect(x - 8, y - 8, 6, 6);
        ctx.strokeRect(x + 2, y - 8, 6, 6);
        ctx.strokeRect(x - 8, y + 2, 6, 6);
        ctx.strokeRect(x + 2, y + 2, 6, 6);
    } else if (name === "trend") {
        ctx.beginPath();
        ctx.moveTo(x - 10, y + 7);
        ctx.lineTo(x - 4, y + 1);
        ctx.lineTo(x + 1, y + 4);
        ctx.lineTo(x + 9, y - 7);
        ctx.stroke();
    } else if (name === "alarm") {
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x + 10, y + 9);
        ctx.lineTo(x - 10, y + 9);
        ctx.closePath();
        ctx.stroke();
        ctx.font = "bold 11px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", x, y + 3);
    } else if (name === "setpoint") {
        var row;
        for (row = 0; row < 3; row++) {
            var offset = (row - 1) * 7;
            ctx.beginPath();
            ctx.moveTo(x - 9, y + offset);
            ctx.lineTo(x + 9, y + offset);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(x + (row === 1 ? 4 : -3), y + offset, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (name === "settings") {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.stroke();
        var tooth;
        for (tooth = 0; tooth < 8; tooth++) {
            var angle = tooth * Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(angle) * 9, y + Math.sin(angle) * 9);
            ctx.lineTo(x + Math.cos(angle) * 11, y + Math.sin(angle) * 11);
            ctx.stroke();
        }
    } else {
        // Generic process/page symbol, also used for an unknown icon name.
        ctx.strokeRect(x - 9, y - 9, 18, 18);
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 3);
        ctx.lineTo(x - 2, y - 2);
        ctx.lineTo(x + 2, y + 2);
        ctx.lineTo(x + 6, y - 3);
        ctx.stroke();
    }
}

function draw() {
    var width = canvas.width;
    var height = canvas.height;
    canvas.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) {
        return;
    }
    var active = targetWindow >= 0 && targetWindow === activeWindow;
    var accent = config.accentColour || "#0F9D8A";
    var fill = config.surfaceColour || "#FFFFFF";
    var border = config.lineColour || "#DCE4EA";
    var text = config.textColour || "#71808A";
    if (active) {
        fill = config.activeColour || "#DDF4F0";
        border = accent;
        text = accent;
    }
    if (pressed) {
        fill = config.pressedColour || "#E8EEEF";
    }
    canvas.save();
    canvas.scale(width / DESIGN_WIDTH, height / DESIGN_HEIGHT);
    roundedRect(canvas, 0.5, 0.5, 133, 57, 7);
    canvas.fillStyle = fill;
    canvas.fill();
    canvas.strokeStyle = border;
    canvas.lineWidth = 1;
    canvas.stroke();
    if (active) {
        canvas.fillStyle = accent;
        roundedRect(canvas, 1, 10, 4, 38, 2);
        canvas.fill();
    }
    canvas.fillStyle = text;
    canvas.strokeStyle = text;
    if (icon !== "none") {
        drawIcon(canvas, icon, 25, 29);
    }
    canvas.font = "bold " + fontSize + "px Arial";
    canvas.textAlign = icon === "none" ? "center" : "left";
    canvas.textBaseline = "middle";
    // Fit longer labels without changing the stored text.
    var textWidth = icon === "none" ? 114 : 77;
    var fittedSize = fontSize;
    while (canvas.measureText(label).width > textWidth && fittedSize > 8) {
        fittedSize--;
        canvas.font = "bold " + fittedSize + "px Arial";
    }
    canvas.fillText(label, icon === "none" ? 67 : 47, 29, textWidth);
    canvas.restore();
}

function isInside(event) {
    return canvas.width > 0 && canvas.height > 0 && event &&
        event.x >= 0 && event.x <= canvas.width &&
        event.y >= 0 && event.y <= canvas.height;
}

mouseArea.on("mousedown", function (event) {
    pressed = isInside(event);
    draw();
});
mouseArea.on("mouseup", function () {
    pressed = false;
    draw();
});
mouseArea.on("click", function (event) {
    pressed = false;
    draw();
    if (!isInside(event)) {
        return;
    }
    if (targetWindow < 0 || !config.navigationWrite) {
        console.log("Navigation button: configure targetWindow and navigationWrite");
        return;
    }
    driver.setData(config.navigationWrite, targetWindow, function (err) {
        if (err) {
            console.log("Navigation write error:", err.message || String(err));
        }
    });
    // Selection follows actual window feedback, not the request.
});

if (config.activePageSub && typeof config.activePageSub.onResponse === "function") {
    config.activePageSub.onResponse(function (err, data) {
        if (err) {
            console.log("Active page subscription error:", err.message || String(err));
            return;
        }
        if (data && data.values && data.values.length > 0) {
            activeWindow = pageNumber(data.values[0]);
            pressed = false;
            draw();
        }
    });
}
draw();
