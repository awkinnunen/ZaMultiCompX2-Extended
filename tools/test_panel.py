"""Offline MOD UI regression test. Set MOD_UI_HTML to a mod-ui/html checkout.
Requires Firefox, Pillow and a built bundle. Pass --render to update the two MOD previews.
"""
import base64
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from PIL import Image

root = Path(__file__).resolve().parents[1]
gui = root / 'modgui'
mod = Path(os.environ['MOD_UI_HTML'])
ttl = (root / 'bin/ZaMultiCompX2Extended.lv2/ZaMultiCompX2Extended.ttl').read_text()
ports = {}
for block in ttl.split('lv2:index ')[1:]:
    fields = dict(re.findall(r'lv2:(default|minimum|maximum|symbol) "?([^ "\n]+)', block.split(']')[0]))
    if 'minimum' in fields:
        ports[fields['symbol']] = [*map(float, [fields.get('default',0), fields['minimum'], fields['maximum']]),
                                   'logarithmic' in block.split(']')[0]]
# Exercise the handles inside the real MOD template, including a zoomed pedalboard.
scripts = ['lib/jquery-1.9.1.min.js', 'lib/jquery.mousewheel.min.js', 'lib/mustache.js', 'modgui.js']
slider = 'data:image/png;base64,' + base64.b64encode((gui/'slider.png').read_bytes()).decode()
css = (gui/'stylesheet-zamulticompx2.css').read_text().replace('{{{cns}}}', '_test')
page = ('<!doctype html><meta charset="utf-8"><style>body{margin:0}#pedal{transform-origin:top left}'
        + (mod/'css/pedals.css').read_text() + css.replace('/resources/slider.png{{{ns}}}',slider)
        + '</style><div id="pedal"></div>'
        + ''.join('<script>' + (mod/'js'/file).read_text() + '</script>' for file in scripts)
        + '<script>const template=' + json.dumps((gui/'icon-zamulticompx2.html').read_text())
        + ', ports=' + json.dumps(ports) + ', editor=' + (gui/'dynamics.js').read_text() + r''';
const pedal = $('#pedal'), state = {}, sent = [];
const pair = [{symbol:'left'},{symbol:'right'}];
pedal.html(Mustache.render(template,{cns:'_test',effect:{ports:{audio:{input:pair,output:pair}}}}));
const v = Object.fromEntries(Object.entries(ports).map(([k,p])=>[k,p[0]]));
Object.assign(v,{linked:1,toggle1:1,toggle2:1,toggle3:1,thr1:-20,thr2:-26,thr3:-32,
                 rat1:2,rat2:4,rat3:6,gr1:4,gr2:5,gr3:6,outlo:-16,outmed:-22,outhi:-28});
function receive(symbol,value){editor({type:'change',data:state,symbol,value})}
editor({type:'start',icon:pedal,ports:Object.keys(v).map(symbol=>({symbol,value:v[symbol]})),data:state},
       {set_port_value:(name,value)=>sent.push([name,value])});
pedal.find('.za-slider-image').each(function(){
    const k=this.getAttribute('mod-port-symbol'),[,lo,hi,log]=ports[k];
    const pct=log?Math.log(v[k]/lo)/Math.log(hi/lo):(v[k]-lo)/(hi-lo);
    this.style.backgroundPositionX=-36*Math.round(74*pct)+'px';
});
for(const k of ['outlo','outmed','outhi'])receive(k,v[k]);
state.draw();
if(location.hash==='#small')pedal.css('transform','scale(.15)');
if(location.hash==='#test'){
    function expect(ok,msg){if(!ok)throw Error(msg)}
    const rail=document.querySelector('.za-rail'), [lo,hi]=rail.querySelectorAll('.za-handle');
    const box=n=>n.getBoundingClientRect();
    const relative=hz=>Math.log(hz/20)/Math.log(700);
    function check(n,hz){
        expect(+n.getAttribute('aria-valuenow')===hz,'wrong readout '+hz);
        expect(Math.abs((box(n).left+box(n).width/2-box(rail).left)/box(rail).width-relative(hz))<.001,'scale');
    }
    function drag(n,to){
        const {x,y,width,height}=box(n),start=x+width/2,cy=y+height/2;
        expect(document.elementFromPoint(start,cy)===n,'obstructed handle');
        n.setPointerCapture=()=>{}; // Synthetic PointerEvents have no OS pointer.
        for(const [type,clientX] of [['pointerdown',start],['pointermove',to],['pointerup',to]])
            n.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:7,clientX,clientY:cy}));
    }
    check(lo,160);check(hi,1400);
    expect(box(document.querySelector('.za-bottom')).bottom<=446,'overflow');
    expect(document.querySelectorAll('.za-rail small[class]').length===2,'default marks');
    expect(pedal.find('[mod-role=input-audio-port]').length===2,'stereo');
    pedal.css('transform','scale(.65)');
    receive('xover1',1400);receive('xover2',1400);
    check(lo,1400);check(hi,1400);expect(!sent.length,'host feedback');
    drag(hi,box(rail).right+50);check(hi,14000);check(lo,1400);
    receive('xover2',1400);drag(lo,box(rail).left-50);check(lo,20);check(hi,1400);
    lo.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    hi.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}));
    expect(JSON.stringify(sent)===JSON.stringify([['xover2',14000],['xover1',20],['xover1',160],['xover2',1401]]),'port writes');
    drag(lo,box(rail).left+relative(3200)*box(rail).width);
    expect(state.values.xover1>3100 && state.values.xover2===Math.ceil(state.values.xover1*4/3),'push up');
    drag(hi,box(rail).left+relative(90)*box(rail).width);
    expect(state.values.xover2<95 && state.values.xover1===Math.floor(state.values.xover2*.75),'push down');
    expect(sent.slice(4).map(change=>change[0]).join()==='xover2,xover1,xover1,xover2','push order');
    receive('xover1',335.25);receive('xover2',4250);check(lo,335.25);check(hi,4250);
    pedal.find('[mod-port-symbol=xover2]').controlWidget('disable');
    hi.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}));check(hi,4250);
    expect(sent.length===8,'disabled');
    lo.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}));check(lo,4250);check(hi,4250);
    expect(sent.length===9 && sent[8][0]==='xover1','do not push locked control');
    document.body.style.background='#14cc71';
}
</script>''')
build = root/'build'
build.mkdir(exist_ok=True)
html = build/'panel-test.html'
html.write_text(page)
with tempfile.TemporaryDirectory() as profile:
    def capture(dest, width, height, suffix):
        subprocess.run(['firefox','--headless','--no-remote','--profile',profile,
                        '--screenshot',str(dest),'--window-size',f'{width},{height}',html.as_uri()+suffix],
                       check=True, timeout=20, capture_output=True)
    capture(build/'panel-test.png',756,446,'#test')
    assert Image.open(build/'panel-test.png').getpixel((740,430))[:3] == (20,204,113)
    if '--render' in sys.argv:
        capture(gui/'screenshot.png',756,446,'')
        capture(gui/'thumbnail.png',114,67,'#small')
print('PASS MOD port writes, recall, zoomed drags, coincident handles, keyboard, reset and lock')
