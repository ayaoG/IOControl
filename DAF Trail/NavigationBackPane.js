/*
DAF TRAIL - NAVIGATION BACK PANE
Weintek EasyBuilder Pro JS Object. Default size: 150 x 530.
Suggested position: 0, 35 on a 1024 x 600 window.
Place behind the separate NavigationButton objects.
This object draws only the pane; it has no touch area or page list.
Import NavigationBackPaneConfig.json in Config > Template.
*/
var canvas = new Canvas();
this.widget.add(canvas);
var config = this.config || {};

function draw() {
    var width = canvas.width;
    var height = canvas.height;
    canvas.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) {
        return;
    }
    canvas.fillStyle = config.backgroundColour || "#F7F9FA";
    canvas.fillRect(0, 0, width, height);
    canvas.strokeStyle = config.lineColour || "#DCE4EA";
    canvas.lineWidth = 1;
    canvas.beginPath();
    canvas.moveTo(width - 0.5, 0);
    canvas.lineTo(width - 0.5, height);
    canvas.stroke();
}
draw();
