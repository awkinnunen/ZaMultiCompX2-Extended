function (event, funcs) {
    var state = event.data;
    if (event.type === "start") {
        var canvas = event.icon.find(".za-plot canvas")[0];
        if (!canvas) return;
        state.values = {};
        event.ports.forEach(function (port) { state.values[port.symbol] = port.value; });
        var readings = {};
        event.icon.find(".za-reading").each(function () {
            var symbol = this.dataset.symbol;
            readings[symbol] = this;

        });
        state.updateReading = function (symbol, value) {
            var field = readings[symbol];
            if (!field) return;
            field.textContent = symbol.startsWith("rat") ? Number(value.toFixed(2)) + ":1" :
                Number(value.toFixed(1)).toString();
        };
        Object.keys(readings).forEach(function (symbol) {
            state.updateReading(symbol, state.values[symbol]);
        });
        // Keep the original MOD widgets as a fallback and for the host's address/disable state.
        if (funcs && funcs.set_port_value) {
            var group = event.icon.find(".za-cross")[0];
            var rail = group.querySelector(".za-rail");
            var handles = rail.querySelectorAll(".za-handle");
            var outputs = group.querySelectorAll("output");
            var widgets = event.icon.find(".za-fallback [mod-port-symbol]").toArray();
            var names = ["xover1", "xover2"], defaults = [160, 1400];
            var drag = null;
            function position(hz) { return Math.log(hz / 20) / Math.log(14000 / 20); }
            function frequency(at) { return 20 * Math.pow(14000 / 20, at); }
            function disabled(i) { return widgets[i].classList.contains("disabled"); }
            function cross(i) {
                var v = state.values;
                return i ? Math.max(v.xover1, v.xover2) : Math.min(v.xover1, v.xover2);
            }
            function writeHz(i, hz) {
                var name = names[i];
                if (state.values[name] === hz) return;
                state.values[name] = hz;
                state.updateReading(name, hz);
                funcs.set_port_value(name, hz);
            }
            function setHz(i, hz) {
                var other = 1 - i, before = cross(i), next = cross(other);
                hz = Math.max(20, Math.min(14000, Math.round(hz)));
                if (disabled(i) || hz === before) return;
                // 4:3 is one grip width on this log scale. Push only during approach.
                // At the two end stops the grips can share a frequency.
                if (disabled(other)) {
                    if (state.values.xover1 > state.values.xover2) return;
                    hz = i ? Math.max(hz, next) : Math.min(hz, next);
                } else if (i === 0 && hz > before) {
                    next = Math.max(next, Math.min(14000, Math.ceil(hz * 4 / 3)));
                } else if (i === 1 && hz < before) {
                    next = Math.min(next, Math.max(20, Math.floor(hz * 3 / 4)));
                }
                // Move the neighbour first so the intermediate pair stays ordered.
                writeHz(other, next);
                writeHz(i, hz);
                state.updateCross();
            }
            state.updateCross = function () {
                var span = (position(cross(1)) - position(cross(0))) * 466;
                rail.classList.toggle("za-close", span < 20);
                rail.classList.toggle("za-near", span < 32);
                names.forEach(function (name, i) {
                    var hz = cross(i), at = 100 * position(hz) + "%";
                    var label = Math.round(hz) + " Hz";
                    rail.style.setProperty(i ? "--high" : "--low", at);
                    handles[i].style.left = at;
                    handles[i].setAttribute("aria-valuenow", hz);
                    handles[i].setAttribute("aria-valuetext", label);
                    outputs[i].textContent = label;
                });
            };
            [20, 50, 100, 160, 300, 500, 1000, 1400, 3000, 5000, 10000, 14000].forEach(function (hz) {
                var tick = document.createElement("small");
                tick.style.left = 100 * position(hz) + "%";
                tick.textContent = hz >= 1000 ? hz / 1000 + "k" : hz;
                if (defaults.includes(hz)) {
                    tick.className = hz === defaults[0] ? "za-low" : "za-high";
                    tick.title = "Default " + hz + " Hz";
                }
                rail.appendChild(tick);
            });
            handles.forEach(function (handle, i) {
                handle.title = "Double-click to reset to " + defaults[i] + " Hz. Shift for fine adjustment.";
                function step(fine, direction) {
                    var hz = cross(i);
                    setHz(i, hz + direction * (fine ? 1 : Math.max(1, Math.round(hz * .01))));
                }
                handle.onkeydown = function (e) {
                    if (e.key === "Home") setHz(i, 20);
                    else if (e.key === "End") setHz(i, 14000);
                    else if (e.key === "ArrowRight" || e.key === "ArrowUp") step(e.shiftKey, 1);
                    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") step(e.shiftKey, -1);
                    else return;
                    e.preventDefault(); e.stopPropagation();
                };
                handle.onwheel = function (e) {
                    if (e.ctrlKey || !e.deltaY) return;
                    e.preventDefault(); e.stopPropagation();
                    step(e.shiftKey, -Math.sign(e.deltaY));
                };
                handle.ondblclick = function () { setHz(i, defaults[i]); };
            });
            ["mousedown", "touchstart", "click", "dblclick"].forEach(function (type) {
                rail.addEventListener(type, function (e) { e.stopPropagation(); });
            });
            rail.onpointerdown = function (e) {
                if (e.button !== 0 || drag) return;
                e.preventDefault(); e.stopPropagation();
                var box = rail.getBoundingClientRect();
                var at = (e.clientX - box.left) / box.width;
                var i = e.target === handles[0] ? 0 : e.target === handles[1] ? 1 :
                    Number(at >= (position(cross(0)) + position(cross(1))) / 2);
                if (disabled(i)) return;
                var handle = handles[i];
                if (e.target !== handle && !e.shiftKey) setHz(i, frequency(at));
                handle.focus({preventScroll:true});
                handle.classList.add("za-grab");
                drag = {id:e.pointerId, i:i, x:e.clientX, width:box.width, start:position(cross(i))};
                handle.setPointerCapture(e.pointerId);
            };
            rail.onpointermove = function (e) {
                if (!drag || drag.id !== e.pointerId) return;
                var delta = (e.clientX - drag.x) / drag.width;
                setHz(drag.i, frequency(drag.start + delta / (e.shiftKey ? 8 : 1)));
            };
            rail.onpointerup = rail.onpointercancel = rail.onlostpointercapture = function (e) {
                if (!drag || drag.id !== e.pointerId) return;
                handles[drag.i].classList.remove("za-grab");
                drag = null;
            };
            state.updateCross();
            group.classList.add("za-ready");
        }
        var detector = event.icon.find('[mod-port-symbol="stereodet"]')[0];
        [["linked", ".za-detector"], ["bassmono", ".za-bass-mono"]].forEach(function (item) {
            var wrapper = event.icon.find(item[1])[0];
            if (state.values[item[0]] === undefined) wrapper.remove();
            else wrapper.hidden = false;
        });
        var switches = event.icon.find(".za-switch").toArray();
        var rows = event.icon.find(".za-band").toArray();
        var colors = rows.map(function (row) { return row.style.getPropertyValue("--band"); });
        var levels = ["outlo", "outmed", "outhi"];
        // The native 4.2 display maps both axes from -56 to -1 dB.
        var left = 34, top = 6, width = 220, height = 84;
        function x(db) { return left + (db + 56) * width / 55; }
        function y(db) { return top + (-1 - db) * height / 55; }
        function transfer(input, threshold, ratio, knee) {
            var width = knee * 6 + 0.01;
            var over = input - threshold;
            if (over < -width / 2) return input;
            if (over > width / 2) return threshold + over / ratio;
            var bend = over + width / 2;
            return input + (1 / ratio - 1) * bend * bend / (2 * width);
        }
        state.draw = function () {
            state.pending = false;
            var v = state.values, ctx = canvas.getContext("2d");
            switches.forEach(function (button) {
                button.setAttribute("aria-pressed", String(v[button.getAttribute("mod-port-symbol")] > 0.5));
            });
            detector.parentElement.hidden = v.linked === 2;
            ctx.setTransform(2, 0, 0, 2, 0, 0);
            ctx.clearRect(0, 0, canvas.width / 2, canvas.height / 2);
            ctx.font = "10px Arial"; ctx.lineWidth = 0.7;
            [-48, -36, -24, -12].forEach(function (db) {
                ctx.strokeStyle = "#46565d"; ctx.beginPath();
                ctx.moveTo(x(db), top); ctx.lineTo(x(db), top + height);
                ctx.moveTo(left, y(db)); ctx.lineTo(left + width, y(db)); ctx.stroke();
                ctx.fillStyle = "#afbec4"; ctx.textAlign = "center"; ctx.fillText(db, x(db), 102);
                ctx.textAlign = "right"; ctx.fillText(db, left - 3, y(db) + 3);
            });
            ctx.textAlign = "center"; ctx.fillText("Input (dB)", left + width / 2, 116);
            ctx.save(); ctx.translate(9, top + height / 2); ctx.rotate(-Math.PI / 2);
            ctx.fillText("Output (dB)", 0, 0); ctx.restore();
            ctx.strokeStyle = "#78888d"; ctx.strokeRect(left, top, width, height);
            ctx.save(); ctx.beginPath(); ctx.rect(left, top, width, height); ctx.clip();
            var solo = v.listen1 || v.listen2 || v.listen3;
            rows.forEach(function (row, index) {
                var n = index + 1, active = v["toggle" + n] > 0.5;

                var reduction = active ? Math.max(0, v["gr" + n]) : 0;
                row.querySelector("b").textContent = active ? reduction.toFixed(1) + " dB" : "OFF";
                row.querySelector("i").style.width = Math.min(100, reduction * 5) + "%";
                if (solo && !v["listen" + n]) return;
                var offset = v.globalgain + v["mak" + n];
                function curveY(input) {
                    return y(transfer(input, v["thr" + n], v["rat" + n], v["kn" + n]) + offset);
                }
                ctx.setLineDash(active ? [] : [3, 3]);
                ctx.globalAlpha = active ? 1 : 0.6;
                ctx.strokeStyle = ctx.fillStyle = colors[index];
                ctx.lineWidth = 1.6; ctx.beginPath();
                for (var i = 0; i <= width; i++) {
                    var input = -56 + 55 * i / width;
                    if (i === 0) ctx.moveTo(left, curveY(input));
                    else ctx.lineTo(left + i, curveY(input));
                }
                ctx.stroke();
                if (active && state.received[levels[index]]) {
                    var level = v[levels[index]];
                    ctx.beginPath(); ctx.arc(x(level), curveY(level), 2.8, 0, 2 * Math.PI); ctx.fill();
                }
            });
            ctx.restore();
        };
        state.received = {};
        state.draw();
    } else if (event.type === "change" && state.draw && Number.isFinite(event.value) && event.symbol) {
        state.updateReading(event.symbol, event.value);
        state.values[event.symbol] = event.value;
        if (state.updateCross && (event.symbol === "xover1" || event.symbol === "xover2")) state.updateCross();
        state.received[event.symbol] = true;
        if (!state.pending) {
            state.pending = true;
            requestAnimationFrame(state.draw);
        }
    }
}
