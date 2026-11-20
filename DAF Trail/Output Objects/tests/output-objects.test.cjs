const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

function subscription() {
    return {
        onResponse(callback) { this.callback = callback; },
        emit(value) { this.callback(null, { values: [value] }); },
        fail() { this.callback(new Error('Disconnected')); }
    };
}
function environment() {
    const writes = [];
    const reads = [];
    const timers = new Map();
    let now = 0, nextTimer = 1;
    function advance(milliseconds) {
        const target = now + milliseconds;
        let steps = 0;
        while (true) {
            const next = [...timers.entries()].filter(([, timer]) => timer.at <= target)
                .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
            if (!next) break;
            if (++steps > 1000) throw new Error('Timer loop');
            now = next[1].at;
            timers.delete(next[0]);
            next[1].callback();
        }
        now = target;
    }
    let objectWidth = 112, objectHeight = 68;
    const context = vm.createContext({
        console: { log() {} },
        setTimeout(callback, delay) {
            const id = nextTimer++;
            timers.set(id, { at: now + delay, callback });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        Canvas: function () {
            const drawn = [];
            const canvas = { width: objectWidth, height: objectHeight, drawn,
                measureText(value) { return { width: String(value).length * 6 }; } };
            for (const method of ['clearRect', 'fillRect', 'strokeRect', 'save', 'restore', 'scale', 'fillText']) {
                canvas[method] = (...args) => drawn.push([method, ...args]);
            }
            canvas.fillText = (value, x, y) => drawn.push(['fillText', value, x, y, canvas.fillStyle]);
            let points = [];
            canvas.beginPath = () => { points = []; };
            canvas.moveTo = canvas.lineTo = (x, y) => { points.push([x, y]); };
            canvas.quadraticCurveTo = (cx, cy, x, y) => { points.push([cx, cy], [x, y]); drawn.push(['curve', cx, cy, x, y]); };
            canvas.closePath = () => {};
            canvas.fill = () => {
                const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
                drawn.push(['roundedFill', Math.min(...xs), Math.min(...ys), Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys)]);
            };
            canvas.stroke = () => {};
            return canvas;
        },
        MouseArea: function () {
            this.handlers = {};
            this.on = (event, callback) => { this.handlers[event] = callback; };
        },
        driver: {
            setData(address, value, callback) { writes.push({ address, value, callback }); },
            getData(address, length, callback) { reads.push({ address, length, callback }); }
        }
    });
    function mount(script, config, width = 112, height = 68) {
        objectWidth = width;
        objectHeight = height;
        const children = [];
        context.config = config;
        context.widget = { add(child) { children.push(child); } };
        // All mounts deliberately share one JS context, as objects can do in EBPro.
        vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context);
        const canvas = children[0];
        canvas.width = width;
        return { canvas, click(x, y = 44) { children[1].handlers.click({ x, y }); } };
    }
    return { writes, reads, mount, advance, timers };
}
function currentText(control) {
    const rows = control.canvas.drawn;
    const start = rows.findLastIndex(row => row[0] === 'clearRect');
    return rows.slice(start).filter(row => row[0] === 'fillText').map(row => row[1]);
}

const env = environment();
const state = subscription(), manual = subscription(), address = {};
const run = env.mount('OutputToggle.js', { requireManual: true, stateSub: state, manualActiveSub: manual, writeAddress: address });
assert(run.canvas.drawn.some(row => row[0] === 'roundedFill' && row[1] === 14 && row[2] === 24 && row[3] === 84 && row[4] === 40), 'switch size preserved');
assert(run.canvas.drawn.some(row => row[0] === 'scale' && row[1] === 1 && row[2] === 1));
run.click(56);
assert.equal(env.writes.length, 0, 'no writes before feedback');
state.emit(0);
manual.emit(0);
run.click(56);
assert.equal(env.writes.length, 0, 'auto mode blocks run changes');
manual.emit(1);
run.click(56, 12);
assert.equal(env.writes.length, 0, 'stacked label is outside touch target');
run.click(10);
assert.equal(env.writes.length, 0, 'label is not a control');
run.click(56);
assert.equal(env.writes[0].address, address);
assert.equal(env.writes[0].value, 1);
run.click(56);
assert.equal(env.writes.length, 1, 'blocks overlapping writes');
env.writes[0].callback(null);
assert(!currentText(run).includes('NO DATA'), 'write acknowledgement preserves known data');
assert(currentText(run).includes('OFF'), 'last confirmed value remains visible while reading');
run.click(56);
assert.equal(env.writes.length, 1, 'ack alone is not feedback');
state.emit(1);
env.reads.at(-1).callback(null, { values: [0] });
assert(currentText(run).includes('ON'), 'newer subscription beats older readback');
run.click(56);
assert.equal(env.writes[1].value, 0);
// Echo arriving before completion must remain usable.
state.emit(0);
env.writes[1].callback(null);
run.click(56);
assert.equal(env.writes[2].value, 1);
env.writes[2].callback(new Error('Write failed'));
assert(run.canvas.drawn.some(row => row[0] === 'fillText' && row[1] === 'WRITE FAILED'));
state.emit(0);
manual.fail();
run.click(56);
assert.equal(env.writes.length, 3, 'manual subscription errors disable control');

const modeState = subscription(), modeAddress = {};
const mode = env.mount('OutputToggle.js', { requireManual: false, stateSub: modeState, writeAddress: modeAddress });
modeState.emit(0);
mode.click(56);
assert.equal(env.writes.at(-1).address, modeAddress);
assert.equal(env.writes.at(-1).value, 1, 'manual mode can be requested from auto');
modeState.emit(1);
env.writes.at(-1).callback(null);
mode.click(56);
assert.equal(env.writes.at(-1).value, 0);
modeState.emit(0);
env.writes.at(-1).callback(null);
for (const invalid of [null, undefined, '', 2, 'bad', NaN]) {
    const previous = env.writes.length;
    modeState.emit(invalid);
    mode.click(56);
    assert.equal(env.writes.length, previous, 'invalid bit cannot toggle');
}

const speedState = subscription(), speedManual = subscription(), speedAddress = {};
const speedConfig = { minimumHz: 0, maximumHz: 50, stepHz: 0.5, rawPerHz: 10,
    requireManual: true, integerRaw: true, decimalPlaces: 1, speedSub: speedState,
    manualActiveSub: speedManual, speedWrite: speedAddress };
const speed = env.mount('SpeedSetpoint.js', speedConfig, 200);
for (const [x, width] of [[8, 32], [46, 92], [160, 32]]) {
    assert(speed.canvas.drawn.some(row => row[0] === 'roundedFill' && row[1] === x && row[2] === 24 && row[3] === width && row[4] === 40), 'speed control dimensions preserved');
}
speedState.emit(250);
let count = env.writes.length;
speed.click(176);
assert.equal(env.writes.length, count, 'unknown manual status blocks speed');
speedManual.emit(1);
speed.click(176, 12);
speed.click(92, 44);
assert.equal(env.writes.length, count, 'speed label and numeric field do not trigger +/-');
speed.click(176);
assert.equal(env.writes.at(-1).value, 255);
assert.equal(env.writes.at(-1).address, speedAddress);
speedState.emit(255);
env.writes.at(-1).callback(null);
speed.click(24);
assert.equal(env.writes.at(-1).value, 250);
speedState.emit(250);
env.writes.at(-1).callback(null);
speedState.emit(500);
count = env.writes.length;
speed.click(176);
assert.equal(env.writes.length, count, 'upper limit');
speedState.emit(0);
speed.click(24);
assert.equal(env.writes.length, count, 'lower limit');
for (const invalid of [null, '', true, 'bad', -1, 501]) {
    speedState.emit(invalid);
    speed.click(176);
    assert.equal(env.writes.length, count, 'bad or out-of-range speed blocks adjustment');
}
const realSub = subscription();
const real = env.mount('SpeedSetpoint.js', { ...speedConfig, speedSub: realSub,
    rawPerHz: 1, integerRaw: false, requireManual: false }, 200);
realSub.emit(25);
real.click(176);
assert.equal(env.writes.at(-1).value, 25.5, 'REAL Hz scaling');
const badSub = subscription();
const bad = env.mount('SpeedSetpoint.js', { ...speedConfig, speedSub: badSub,
    rawPerHz: 1, integerRaw: true, requireManual: false }, 200);
badSub.emit(25);
count = env.writes.length;
bad.click(176);
assert.equal(env.writes.length, count, 'invalid integer raw step');

// Later objects cannot overwrite earlier controls' config or subscriptions.
manual.emit(1);
state.emit(0);
run.click(56);
assert.equal(env.writes.at(-1).address, address, 'instances remain independent');
env.writes.at(-1).callback(null);
env.mount('OutputBackPane.js', { equipmentName: 'PUMP 01' }, 240, 220);
// Shipped templates must work without any manual-mode subscription.
for (const [file, script, stateKey, x, width] of [
    ['OnOffToggleConfig.json', 'OutputToggle.js', 'stateSub', 56, 112],
    ['SpeedSetpointConfig.json', 'SpeedSetpoint.js', 'speedSub', 176, 200]
]) {
    const config = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    // Exercise the legacy Boolean encoding in this shared control test.
    if (file === 'OnOffToggleConfig.json') config.stateEncoding = 'boolean';
    assert.equal(config.requireManual, false);
    config[stateKey] = subscription();
    config.writeAddress = {};
    config.speedWrite = {};
    config.manualActiveSub = { onResponse() { throw new Error('Unused manual subscription'); } };
    const control = env.mount(script, config, width);
    if (stateKey === 'speedSub') {
        assert.equal(config.rawPerHz, 1);
        assert.equal(config.integerRaw, false);
    }
    config[stateKey].emit(stateKey === 'speedSub' ? 25.0 : 0);
    const before = env.writes.length;
    control.click(x);
    assert.equal(env.writes.length, before + 1, 'template operates without manual feedback');
    assert.equal(env.writes.at(-1).value, stateKey === 'speedSub' ? 25.5 : 1);
    env.writes.at(-1).callback(null);
}
for (const file of fs.readdirSync(root).filter(name => name.endsWith('.json'))) {
    JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}
// The same feedback ordering fix must apply to both toggles and REAL speed.
for (const [script, template, key, x, width, initial, next, height = 68] of [
    ['OutputToggle.js', 'OnOffToggleConfig.json', 'stateSub', 56, 112, 0, 1],
    ['OutputToggle.js', 'ForceManualSwitchConfig.json', 'stateSub', 56, 112, 0, 1],
    ['SpeedSetpoint.js', 'SpeedSetpointConfig.json', 'speedSub', 176, 200, 25, 25.5],
    ['SpeedSetpointVertical.js', 'SpeedSetpointVerticalConfig.json', 'speedSub', 56, 112, 25, 25.5, 124]
]) {
    const fixture = environment();
    const sub = subscription();
    const readAddress = {}, writeAddress = {};
    sub.address = readAddress;
    const config = JSON.parse(fs.readFileSync(path.join(root, template), 'utf8'));
    if (template === 'OnOffToggleConfig.json') config.stateEncoding = 'boolean';
    Object.assign(config, { [key]: sub, writeAddress, speedWrite: writeAddress });
    const control = fixture.mount(script, config, width, height);
    assert.equal(fixture.writes.length, 0, 'startup must not write');
    assert.equal(fixture.reads[0].address, readAddress, 'read uses configured subscription address');
    assert.equal(fixture.reads[0].length, 1);
    fixture.reads[0].callback(null, { values: [initial] });
    assert(!currentText(control).includes('NO DATA'), 'initial read provides unchanged PLC data');
    sub.callback(null, {});
    sub.callback(null, { values: [] });
    assert(!currentText(control).includes('NO DATA'), 'empty notification preserves known data');
    control.click(x);
    assert.equal(fixture.writes.at(-1).value, next);
    fixture.writes.at(-1).callback(null);
    assert(!currentText(control).includes('NO DATA'), 'late feedback never blanks display');
    const count = fixture.writes.length;
    control.click(x);
    assert.equal(fixture.writes.length, count, 'readback blocks repeated writes');
    // PLC may keep the original value, so there is no change notification.
    fixture.reads.at(-1).callback(null, { values: [initial] });
    assert(!currentText(control).includes('NO DATA'), 'unchanged readback recovers without subscription event');
    control.click(x);
    assert.equal(fixture.writes.length, count + 1);
    fixture.writes.at(-1).callback(null);
    fixture.reads.at(-1).callback(new Error('Read timeout'));
    assert(currentText(control).includes('READ FAILED'), 'real communication failure stays visible');
    const failedCount = fixture.writes.length;
    control.click(x);
    assert.equal(fixture.writes.length, failedCount, 'read failure disables writes');
    sub.emit(initial);
    assert(!currentText(control).includes('READ FAILED'), 'valid feedback clears recovered read error');
    control.click(x);
    sub.emit(next);
    const readCount = fixture.reads.length;
    fixture.writes.at(-1).callback(null);
    assert.equal(fixture.reads.length, readCount, 'early feedback needs no extra read');
    // A late startup response cannot overwrite newer feedback.
    fixture.reads[0].callback(null, { values: [initial] });
    assert(!currentText(control).includes('NO DATA'));
    // Reopening a page can immediately consume cached subscription data.
    const cachedEnv = environment();
    const cached = subscription();
    cached.latestData = { values: [initial] };
    const reopened = cachedEnv.mount(script, { ...config, [key]: cached }, width, height);
    assert(!currentText(reopened).includes('NO DATA'), 'cached data initializes page');
    assert.equal(cachedEnv.reads.length, 0, 'no redundant initial read when cached data exists');
}
for (const [script, template, key, x, width, initial, height = 68] of [
    ['OutputToggle.js', 'OnOffToggleConfig.json', 'stateSub', 56, 112, 0],
    ['OutputToggle.js', 'ForceManualSwitchConfig.json', 'stateSub', 56, 112, 0],
    ['SpeedSetpoint.js', 'SpeedSetpointConfig.json', 'speedSub', 176, 200, 25],
    ['SpeedSetpointVertical.js', 'SpeedSetpointVerticalConfig.json', 'speedSub', 56, 112, 25, 124]
]) {
    const fixture = environment(), sub = subscription();
    sub.address = {};
    const config = JSON.parse(fs.readFileSync(path.join(root, template), 'utf8'));
    if (template === 'OnOffToggleConfig.json') config.stateEncoding = 'boolean';
    Object.assign(config, { [key]: sub, writeAddress: {}, speedWrite: {} });
    const control = fixture.mount(script, config, width, height);
    fixture.reads[0].callback(null, { values: [initial] });
    sub.fail();
    assert(currentText(control).includes('READ FAILED'));
    let readCount = fixture.reads.length;
    fixture.advance(999);
    assert.equal(fixture.reads.length, readCount, 'retry is rate limited');
    fixture.advance(1);
    assert.equal(fixture.reads.length, readCount + 1, 'automatic retry without a changed value');
    // Further subscription errors must not invalidate a successful recovery read.
    sub.fail();
    fixture.advance(1000);
    assert.equal(fixture.reads.length, readCount + 1, 'retry does not overlap an active read');
    fixture.reads.at(-1).callback(null, { values: [initial] });
    assert(!currentText(control).includes('READ FAILED'), 'unchanged value recovers');
    readCount = fixture.reads.length;
    fixture.advance(2000);
    assert.equal(fixture.reads.length, readCount, 'healthy recovery stops polling');
    for (let drop = 0; drop < 3; drop++) {
        sub.fail();
        fixture.advance(1000);
        fixture.reads.at(-1).callback(new Error('Still disconnected'));
        fixture.advance(1000);
        fixture.reads.at(-1).callback(null, { values: [initial] });
        assert(!currentText(control).includes('READ FAILED'), 'repeated disconnect/reconnect recovers');
    }
    // Missing read callbacks cannot prevent future recovery attempts.
    sub.fail();
    fixture.advance(1000);
    const lostRead = fixture.reads.at(-1);
    fixture.advance(5000);
    assert(currentText(control).includes('READ FAILED'));
    fixture.advance(1000);
    assert.notEqual(fixture.reads.at(-1), lostRead);
    fixture.reads.at(-1).callback(null, { values: [initial] });
    lostRead.callback(new Error('Late old failure'));
    assert(!currentText(control).includes('READ FAILED'), 'expired callback cannot undo recovery');
    // Missing write callbacks recover by reading, never by replaying commands.
    control.click(x);
    const lostWrite = fixture.writes.at(-1);
    const writeCount = fixture.writes.length;
    fixture.advance(5000);
    assert(currentText(control).includes('WRITE FAILED'));
    fixture.advance(1000);
    fixture.reads.at(-1).callback(null, { values: [initial] });
    assert.equal(fixture.writes.length, writeCount, 'failed command is never replayed');
    assert(!currentText(control).includes('WRITE FAILED'));
    lostWrite.callback(null);
    control.click(x);
    assert.equal(fixture.writes.length, writeCount + 1, 'new user command works after recovery');
    fixture.writes.at(-1).callback(new Error('Write rejected'));
    fixture.advance(1000);
    fixture.reads.at(-1).callback(null, { values: [initial] });
    assert(!currentText(control).includes('WRITE FAILED'), 'write failure recovery also clears status');
}
const verticalEnv = environment(), verticalSub = subscription();
const verticalConfig = JSON.parse(fs.readFileSync(path.join(root, 'SpeedSetpointVerticalConfig.json'), 'utf8'));
Object.assign(verticalConfig, { speedSub: verticalSub, speedWrite: {} });
const vertical = verticalEnv.mount('SpeedSetpointVertical.js', verticalConfig, 112, 124);
verticalEnv.reads[0].callback(null, { values: [25] });
for (const [x, y, width, height] of [[10, 24, 92, 24], [10, 52, 92, 40], [10, 96, 92, 24]]) {
    assert(vertical.canvas.drawn.some(row => row[0] === 'roundedFill' && row[1] === x && row[2] === y && row[3] === width && row[4] === height), 'vertical control uses short wide buttons');
}
for (const [x, y] of [[56, 12], [56, 72], [56, 122], [5, 44]]) vertical.click(x, y);
assert.equal(verticalEnv.writes.length, 0, 'vertical labels, reading and margins do not adjust speed');
vertical.click(56, 44);
assert.equal(verticalEnv.writes.at(-1).value, 25.5, 'top button increases');
verticalSub.emit(25.5);
verticalEnv.writes.at(-1).callback(null);
vertical.click(56, 108);
assert.equal(verticalEnv.writes.at(-1).value, 25, 'bottom button decreases');
verticalSub.emit(0);
verticalEnv.writes.at(-1).callback(null);
let verticalWrites = verticalEnv.writes.length;
vertical.click(56, 108);
assert.equal(verticalEnv.writes.length, verticalWrites, 'vertical lower limit');
verticalSub.emit(50);
vertical.click(56, 44);
assert.equal(verticalEnv.writes.length, verticalWrites, 'vertical upper limit');
verticalSub.emit(25);
vertical.canvas.width = 224;
vertical.canvas.height = 248;
vertical.click(112, 232);
assert.equal(verticalEnv.writes.at(-1).value, 24.5, 'resized vertical hit test');
for (const [width, height] of [[240, 220], [112, 400], [140, 80], [80, 32]]) {
    const paneEnv = environment();
    const pane = paneEnv.mount('OutputBackPane.js', { equipmentName: 'FEED TRANSFER PUMP' }, width, height);
    assert.equal(pane.canvas.font, 'bold 12px Arial', 'pane title keeps fixed font size');
    assert(!pane.canvas.drawn.some(row => row[0] === 'scale'), 'pane does not stretch text');
    assert(pane.canvas.drawn.some(row => row[0] === 'roundedFill' && row[1] === 0.5 && row[2] === 0.5 && row[3] === width - 1 && row[4] === height - 1), 'pane fills actual dimensions');
    const titleLines = currentText(pane);
    assert(titleLines.length >= 1 && titleLines.length <= 2);
    assert(titleLines.every(line => pane.canvas.measureText(line).width <= width - 28), 'title fits available width');
}
const dynamicEnv = environment(), dynamicSub = subscription();
dynamicSub.latestData = { values: [25] };
const dynamic = dynamicEnv.mount('SpeedSetpointVertical.js', { ...verticalConfig, speedSub: dynamicSub }, 160, 160);
assert(!dynamic.canvas.drawn.some(row => row[0] === 'scale'), 'vertical speed does not stretch text');
assert(dynamic.canvas.drawn.some(row => row[0] === 'roundedFill' && row[1] === 10 && row[2] === 24 && row[3] === 140 && row[4] === 24), 'button width follows actual object width');
dynamic.click(140, 36);
assert.equal(dynamicEnv.writes.at(-1).value, 25.5, 'widened button touch region follows geometry');
const tiny = dynamicEnv.mount('SpeedSetpointVertical.js', { ...verticalConfig, speedSub: subscription() }, 70, 100);
const beforeTiny = dynamicEnv.writes.length;
tiny.click(35, 36);
assert.equal(dynamicEnv.writes.length, beforeTiny, 'too-small object cannot accept writes');
assert(currentText(tiny).includes('RESIZE'));
for (const [script, template, width, height, x] of [
    ['SpeedSetpoint.js', 'SpeedSetpointConfig.json', 200, 68, 176],
    ['SpeedSetpointVertical.js', 'SpeedSetpointVerticalConfig.json', 112, 124, 56]
]) {
    const blankEnv = environment(), sub = subscription();
    sub.latestData = { values: [25] };
    const config = JSON.parse(fs.readFileSync(path.join(root, template), 'utf8'));
    if (template === 'OnOffToggleConfig.json') config.stateEncoding = 'boolean';
    assert.equal(config.nativeInputOverlay, true);
    config.speedSub = sub;
    config.speedWrite = {};
    const blank = blankEnv.mount(script, config, width, height);
    assert(!currentText(blank).includes('25.0'), 'native input field is blank');
    blank.click(x, 36);
    assert.equal(blankEnv.writes.at(-1).value, 25.5, 'blank field does not affect +/- logic');
    const visibleEnv = environment();
    const visibleSub = subscription();
    visibleSub.latestData = { values: [25] };
    const visible = visibleEnv.mount(script, { ...config, speedSub: visibleSub, nativeInputOverlay: false }, width, height);
    assert(currentText(visible).includes('25.0'), 'optional JS value display still works');
}
const uintTemplate = JSON.parse(fs.readFileSync(path.join(root, 'OnOffToggleConfig.json'), 'utf8'));
assert.equal(uintTemplate.stateEncoding, 'uintBits');
assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'ForceManualSwitchConfig.json'), 'utf8')).stateEncoding, 'boolean');
for (const [word, label] of [[0, 'OFF'], [1, 'ON'], [2, 'ERROR'], [3, 'ERROR'], [4, 'OFF'], [5, 'ON'], [6, 'ERROR'], [65535, 'ERROR']]) {
    const f = environment(), sub = subscription(), statusAddress = {}, commandAddress = {};
    sub.address = statusAddress;
    sub.latestData = { values: [word] };
    const control = f.mount('OutputToggle.js', { ...uintTemplate, stateSub: sub, writeAddress: commandAddress });
    assert(currentText(control).includes(label), `UINT ${word} display`);
    if (word & 2) {
        const frame = control.canvas.drawn.slice(control.canvas.drawn.findLastIndex(row => row[0] === 'clearRect'));
        assert(frame.some(row => row[0] === 'fillText' && row[1] === 'ERROR' && row[4] === '#D94C4C'), 'fault text is red');
    }
    assert.equal(f.writes.length, 0, 'reading status never writes');
    control.click(56, 63);
    assert.equal(f.reads.at(-1).address, commandAddress, 'click reads command independently of status');
    assert.equal(f.writes.length, 0, 'wait for command before toggling');
    // Faulted/off feedback must not prevent clearing an existing ON request.
    f.reads.at(-1).callback(null, { values: [1] });
    assert.equal(f.writes.at(-1).address, commandAddress);
    assert.equal(f.writes.at(-1).value, 0);
    f.writes.at(-1).callback(null);
    assert.equal(f.reads.at(-1).address, statusAddress, 'readback uses status address');
    f.reads.at(-1).callback(null, { values: [word] });
    control.click(56, 44);
    f.reads.at(-1).callback(null, { values: [0] });
    assert.equal(f.writes.at(-1).value, 1);
    sub.emit(word);
    f.writes.at(-1).callback(null);
    sub.fail();
    f.advance(1000);
    assert.equal(f.reads.at(-1).address, statusAddress);
    f.reads.at(-1).callback(null, { values: [word] });
    assert(currentText(control).includes(label), 'UINT state recovers after communication failure');
}
for (const badWord of [null, undefined, '', -1, 65536, 1.5, NaN, 'bad', true]) {
    const f = environment(), sub = subscription();
    sub.latestData = { values: [badWord] };
    const control = f.mount('OutputToggle.js', { ...uintTemplate, stateSub: sub, writeAddress: {} });
    control.click(56);
    assert.equal(f.writes.length, 0, 'invalid UINT cannot control output');
    assert(currentText(control).includes('---'));
}
for (const badCommand of [null, 2, 3, 'bad']) {
    const f = environment(), sub = subscription();
    sub.address = {};
    sub.latestData = { values: [2] };
    const control = f.mount('OutputToggle.js', { ...uintTemplate, stateSub: sub, writeAddress: {} });
    control.click(56);
    f.reads.at(-1).callback(null, { values: [badCommand] });
    assert.equal(f.writes.length, 0, 'invalid command read never writes');
}
const timeoutEnv = environment(), timeoutSub = subscription();
timeoutSub.address = {};
timeoutSub.latestData = { values: [1] };
const timeoutControl = timeoutEnv.mount('OutputToggle.js', { ...uintTemplate, stateSub: timeoutSub, writeAddress: {} });
timeoutControl.click(56);
const expiredCommandRead = timeoutEnv.reads.at(-1);
timeoutEnv.advance(6000);
timeoutEnv.reads.at(-1).callback(null, { values: [1] });
expiredCommandRead.callback(null, { values: [0] });
assert.equal(timeoutEnv.writes.length, 0, 'expired command read cannot cause a delayed start');
assert(currentText(timeoutControl).includes('ON'));
console.log('PASS: UINT status bits/fault priority, separate command reads, Boolean compatibility, both speed layouts, geometry, comms recovery, timeouts and no command replay.');
