# ZaMultiCompX2 Extended

A three-band stereo LV2 compressor for MOD Desktop and MOD devices. This independent version of Damien Zammit’s [ZaMultiCompX2](https://github.com/zamaudio/zam-plugins/tree/master/plugins/ZaMultiCompX2) combines optimized audio processing with a MOD panel, live transfer curves and gain reduction meters.

![Extended MOD panel showing three bands, detector modes, transfer curves and gain reduction](modgui/screenshot.png)

[Try the crossover strip in your browser](https://awkinnunen.github.io/audio-plugins/#zam) · [Native desktop plug-ins](https://github.com/awkinnunen/audio-plugins/releases/tag/desktop-2026-12-21-wave)

## Install version 1.0.2

Download a [release package](https://github.com/awkinnunen/ZaMultiCompX2-Extended/releases/tag/v1.0.2-ui.1). Each binary archive contains one complete `ZaMultiCompX2Extended.lv2` folder. Keep its contents together.

* **MOD Dwarf** — Use the Dwarf archive (AArch64). With the Dwarf connected over USB, run this from the download directory on Linux. The MOD SDK installer unpacks the archive on the pedal.

  ```sh
  base64 ZaMultiCompX2-Extended-1.0.2-Dwarf.tar.gz | curl --fail --show-error -F 'package=@-;filename=ZaMultiCompX2Extended.tar.gz' http://192.168.51.1/sdk/install
  ```

  Check the response for `"ok": true` and refresh the pedalboard page.

* **MOD Desktop on Linux x86-64** — Close MOD Desktop, extract the Desktop archive, copy the folder to `~/Documents/MOD Desktop/lv2/` and reopen the application.

Search for **ZaMultiCompX2 Extended** and add it to the pedalboard. The release includes SHA-256 checksums and a complete source archive with DPF and build instructions.

## Controls

Each band has threshold, ratio, attack, release, knee, makeup gain, enable and solo controls. The crossover frequencies and master trim are shared. Dashed curves indicate disabled bands. The dots show the measured band levels mapped onto their static transfer curves. The meters show actual gain reduction.

### Crossover strip

The centre strip shows both crossovers on a logarithmic 20 Hz–14 kHz scale. Red controls Low/Mid and blue controls Mid/High. The triangles mark the original 160 Hz and 1,400 Hz defaults. Dragging into the other handle pushes it ahead by one grip width. Pulling back leaves it in place. At an end stop the grips stack vertically so both remain accessible.

Hold Shift to fine-tune or double-click a handle to reset it. Keyboard arrows and a mouse wheel work on either handle. The LV2 symbols `xover1` and `xover2` and their values in hertz are unchanged. Both ranges now cover the full scale. Check the limits of existing controller mappings. External automation can set narrow or equal splits. If automation crosses, the DSP uses the lower frequency first and leaves both host values untouched.

| Detector | Louder channel | L/R average |
| --- | --- | --- |
| Classic (default) | Apply the larger reduction to both channels | Average the two gain reductions in dB |
| Linked | Detect the larger absolute input | Average the absolute inputs before calculating reduction |
| Dual Mono | Independent compression per channel | Link source is hidden and ignored |

Classic and Linked give the same result with Louder channel. Dual Mono displays the larger of the two reductions for each band. Bass Mono sums only the low band after processing, including when soloed. Enable it to reproduce the original plugin’s low-band routing with Average.

The DSP caches block-level coefficients, shares gain calculations where possible and updates level readouts once per block. The browser draws the panel.

## Build on Linux

Install Git, GNU Make, a C/C++ toolchain and pkg-config. The first build fetches a pinned version of DPF. Run the following in a terminal.

```sh
git clone https://github.com/awkinnunen/ZaMultiCompX2-Extended.git
cd ZaMultiCompX2-Extended
make
```

Copy the entire `bin/ZaMultiCompX2Extended.lv2` directory to your LV2 search path, for example `~/.lv2/` or `~/Documents/MOD Desktop/lv2/`, then restart the host. MOD hosts render the bundled web interface. Other LV2 hosts can use their generic controls.

To build both MOD archives on Linux x86-64, set `ARM` to the Bootlin AArch64 glibc stable 2018.02-2 `aarch64-linux-g++` executable and run `bash tools/dwarf.sh`. The two packages go into `build/release/`. The LV2 version is 2.2. To exercise the panel after running `make`, set `MOD_UI_HTML` to a mod-ui/html checkout and run `python3 tools/test_panel.py` with Firefox and Pillow available.

The standard Make build targets the machine running Make. A MOD Dwarf requires an ARM build compatible with its firmware. A desktop x86-64 binary cannot run on the pedal.

## Compatibility

The LV2 URI is `https://github.com/awkinnunen/ZaMultiCompX2-Extended`. The original plugin and Extended can coexist. Existing boards and presets using `urn:zamaudio:ZaMultiCompX2` still refer to the original plugin. To migrate, add Extended and copy the settings before removing the old instance.

## License and credits

GNU GPL version 2 or later. See [COPYING](COPYING) and [credits, source revisions and third-party notices](CREDITS.md).
