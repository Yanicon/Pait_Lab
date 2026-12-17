import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { preload } from 'react-dom';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { GameButton } from '../kit';
import type { Destination } from './model';
import { nightFrame, nightProject, plateArea, shortRailControls, southRailTop, townLots } from './nightProjection';
import { nightStage, NIGHT_LAP, paintNight, type NightSprites } from './nightLife';
import { paintNightSnow } from './nightSnowfall';
import { fetchTrainDepth, fetchVehicleDepth, trainDepthKey } from './trainDepth';
import { nightPlatePreviews } from './nightPlatePreview';
import { milestones, nightPlate, progressDetails, type VisitorBounds } from './nightProgress';
import { compactEggEntries, compactEggTarget, easterSpots, eggLayout, eggTarget, initialEggs, type Eggs, type Spot, type EggId } from './easterLayout';
import { sceneGeometry } from './easterArt';
import { festivalLayout, marketTarget, marketUnit, stalls, type Market } from './festivalLife';
import { useTownProgressClearance } from './useTownProgressClearance';
import './town-map.css';
import './night-town.css';

const Fallback=lazy(()=>import('./ValleyFallback'));
const periods=['Рождественский вечер','Первые огни','Ярмарка открыта','Город собирается','Праздничные улицы','Центральная площадь','Золотой Новый год'];
const destinationOrder=['santa','first','second','flight'] as const;
const nightAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/night/'+file;
const artAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/art/'+file+'.webp';
const trainAtlas='train-night-64.webp', fairAtlas='festival-atlas.webp', vehicleDepth='train-vehicle-depth.bin.gz';
const PLATE_FAILURE_MS=12000;
const STARTUP_GRACE_MS=6500;
type StartupFrame={file:string;status:'ready'|'partial'};
function constrainedPhone(isPhone:boolean) {
  const link=(navigator as Navigator&{connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;
  return isPhone&&!!link&&(link.saveData||link.effectiveType==='slow-2g'||link.effectiveType==='2g'||
    link.effectiveType==='3g'||!!link.downlink&&link.downlink<2);
}
type Props={ stars:number;onTravel:(destination:Destination)=>void;onReady?:()=>void;reducedMotion?:boolean;sound?:boolean;lowGraphics?:boolean;gameNames?:{first:string;second:string} };

function FallbackTown({onReady,...props}:Props){
  // The lazy fallback has mounted; let its first local canvas paint run first.
  useEffect(()=>onReady?.(),[onReady]);
  return <Fallback {...props}/>;
}

export default function TownMap(props:Props){
  const [unavailable,fail]=useState(false);
  const flagUnavailable=useCallback(()=>fail(true),[]);
  return unavailable
    ? <Suspense fallback={null}><FallbackTown {...props}/></Suspense>
    : <NightTown {...props} onError={flagUnavailable}/>;
}

function NightTown({stars,onTravel,onReady,reducedMotion=false,sound=false,lowGraphics=false,gameNames,onError}:Props&{onError:()=>void}){
  const town=useRef<HTMLElement>(null), canvas=useRef<HTMLCanvasElement>(null), snowCanvas=useRef<HTMLCanvasElement>(null);
  useTownProgressClearance(town);
  const plateImage=useRef<HTMLImageElement>(null);
  const visitorBounds=useRef<readonly VisitorBounds[]>([]);
  const [navigationBounds,setNavigationBounds]=useState<readonly VisitorBounds[]>([]);
  const [shops,setShops]=useState<Market>({cocoa:false,gifts:false});
  const [festivalReady,setFestivalReady]=useState(false);
  const [eggs,setEggs]=useState<Eggs>(initialEggs),[spots,setSpots]=useState<Spot[]>([]);
  const [notice,setNotice]=useState('');
  const [compactControl,setCompactControl]=useState<{left:number;top:number}|null>(null);
  useEffect(()=>{
    if(!notice)return;
    const timeout=setTimeout(()=>setNotice(''),2450);
    return ()=>clearTimeout(timeout);
  },[notice]);
  const elapsed=useRef(0),lastTravel=useRef(-Infinity),refresh=useRef<()=>void>(()=>{}),inputRef=useRef({stars,sound,lowGraphics,reducedMotion,shops,eggs,spots,paused:false});
  const [frame,setFrame]=useState(()=>typeof window==='undefined'?nightFrame(960,600):nightFrame(window.innerWidth,window.innerHeight));
  const [loaded,setLoaded]=useState(''),[paused,setPaused]=useState(false);
  const [canvasAvailable,setCanvasAvailable]=useState<boolean|null>(null);
  const [startup,setStartup]=useState<StartupFrame>();
  const [prefersReduced,setPrefersReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  inputRef.current={stars,sound,lowGraphics,reducedMotion:reducedMotion||prefersReduced,paused,shops,eggs,spots};
  const held=reducedMotion||prefersReduced||paused;
  const earned=Math.min(120,Math.max(0,Number.isFinite(stars)?Math.floor(stars):0)),stage=nightStage(earned),next=milestones[stage];
  const [unavailablePlates,setUnavailablePlates]=useState<string[]>([]);
  const preferred=nightPlate(frame,stage);
  const plate=unavailablePlates.includes(preferred)?frame.plate.file:preferred;
  const activePlate=useRef(plate);
  activePlate.current=plate;
  // React can discover this scene before it commits its effects. Request the
  // above-the-fold art in that first render rather than serially after it.
  // On a slow phone retain the plate/audio-first network priority.
  if(!startup&&!constrainedPhone(frame.plate.width===750)){
    preload(nightAsset(trainAtlas),{as:'image',fetchPriority:'high'});
    preload(nightAsset(fairAtlas),{as:'image'});
  }
  const failPlate=useCallback(()=>{
    // An unavailable festive image should never remove the playable map.
    if(plate!==frame.plate.file)setUnavailablePlates(old=>old.includes(plate)?old:[...old,plate]);
    else onError();
  },[plate,frame.plate.file,onError]);
  useEffect(()=>{
    if(loaded===plate)return;
    const timer=window.setTimeout(failPlate,PLATE_FAILURE_MS);
    return ()=>window.clearTimeout(timer);
  },[loaded,plate,failPlate]);
  useEffect(()=>{
    if(loaded!==plate||startup?.file===plate)return;
    const releasePartial=()=>setStartup(old=>old?.file===plate?old:{file:plate,status:'partial'});
    if(canvasAvailable===false){releasePartial();return;}
    // Only a genuinely hung optional artwork request can reach this limit.
    // The plate and navigation remain usable, and late layers still arrive.
    const timer=window.setTimeout(releasePartial,STARTUP_GRACE_MS);
    return ()=>window.clearTimeout(timer);
  },[loaded,plate,startup,canvasAvailable]);
  useLayoutEffect(()=>{
    if(loaded===plate&&startup?.file===plate)onReady?.();
  },[loaded,plate,startup,onReady]);
  const selectedDepth=useRef(trainDepthKey(plate));
  selectedDepth.current=trainDepthKey(plate);
  const details=progressDetails(stage);
  const names={
    santa:['Дом Санты','Поздравление'],
    first:[gameNames?.first??'Color Sense','Найдите оттенок'],
    second:[gameNames?.second??'Color Gessr','Повторите цвет'],
    flight:['Figma Airlines','Запустите макет'],
  };

  useEffect(()=>{
    const view=town.current, surface=canvas.current, snow=snowCanvas.current;
    if(!view||!surface||!snow)return;
    const mapView=view;
    const c=surface.getContext('2d');
    const snowContext=snow.getContext('2d');
    setCanvasAvailable(Boolean(c));
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    let f=nightFrame(view.clientWidth||1,view.clientHeight||1),drawn=0,cachedW=0,cachedH=0,stamp=0,lastPaint=-Infinity,raf=0,inside=true,closed=false;
    let audio:AudioContext|undefined,whistle:GainNode|undefined,sample:AudioBuffer|undefined,whistlePending=false;
    const loadWhistle=new AbortController();
    async function preloadWhistle(ctx:AudioContext){
      try{
        const file=await fetch(nightAsset('train-whistle.mp3'),{signal:loadWhistle.signal,mode:'same-origin'});
        if(file.ok&&!closed)sample=await ctx.decodeAudioData(await file.arrayBuffer());
      }catch{/* Offline or missing codec: use the synthesized whistle below. */}
    }
    const lapNumber=()=>Math.floor((elapsed.current-5)/NIGHT_LAP);
    let lastLap=lapNumber();
    // Keep an initially reduced pose clear of the snow logo. Retain the same
    // phase if motion is enabled later, rather than snapping six seconds back.
    const trainOffset=inputRef.current.reducedMotion?6:0;
    const assets:NightSprites={trainReady:false};
    type DepthStatus='loading'|'native'|'fallback';
    let trainSettled=false,trainHasArt=false,festivalSettled=false,vehicleStatus:DepthStatus='loading',sceneryStatus:DepthStatus='loading';
    let composedPlate='';
    let depthController:AbortController|undefined,vehicleController:AbortController|undefined;
    let depthWanted:ReturnType<typeof trainDepthKey>;
    function syncTrainVisibility(){
      // The projection can change on ResizeObserver before React swaps out
      // the previous plate. Never paint against a mismatched stage/aspect.
      const current=selectedDepth.current;
      const correct=!!current&&current===depthWanted&&
        (f.plate.width===750)===current.endsWith('tall');
      const status:DepthStatus=correct&&trainSettled&&vehicleStatus!=='loading'&&sceneryStatus!=='loading'
        ?trainHasArt&&vehicleStatus==='native'&&sceneryStatus==='native'?'native':'fallback'
        :'loading';
      assets.trainReady=status!=='loading';
      if(mapView.dataset.trainOcclusion!==status)mapView.dataset.trainOcclusion=status;
    }
    const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;stamp=0;lastPaint=-Infinity;};
    const held=()=>inputRef.current.paused||inputRef.current.reducedMotion;
    const queue=()=>{if(!raf&&c&&!closed&&inside&&!document.hidden)raf=requestAnimationFrame(tick);};
    const pauseAudio=()=>{
      whistle?.disconnect();whistle=undefined;
      if(audio?.state==='running')void audio.suspend().catch(()=>{});
    };
    const paint=()=>{
      syncTrainVisibility();
      const {stars,lowGraphics,shops,spots,eggs,reducedMotion}=inputRef.current;
      if(c)paintNight(c,f,assets,elapsed.current,stars,held(),lowGraphics,shops,spots,eggs,visitorBounds.current,trainOffset);
      if(snowContext)paintNightSnow(snowContext,f.w,f.h,elapsed.current,lowGraphics,reducedMotion);
      const active=activePlate.current, image=plateImage.current;
      if(c&&composedPlate!==active&&assets.trainReady&&festivalSettled&&image?.complete&&image.naturalWidth&&
        image.currentSrc.endsWith('/'+active)){
        composedPlate=active;
        const status=mapView.dataset.trainOcclusion==='native'&&assets.festival?.naturalWidth?'ready':'partial';
        setStartup({file:active,status});
      }
    };
    function toot(){
      if(!inputRef.current.sound||!audio||audio.state!=='running')return false;
      const bus=whistle=audio.createGain(),now=audio.currentTime;
      bus.connect(audio.destination);
      const finish=()=>{bus.disconnect();if(whistle===bus)whistle=undefined;};
      if(sample){
        const source=audio.createBufferSource();
        source.buffer=sample;bus.gain.value=.65;source.connect(bus);
        source.onended=()=>{source.disconnect();finish();};
        source.start(now);return true;
      }
      // Three pipes share a pressure envelope and bend down as the steam clears.
      bus.gain.setValueAtTime(.0001,now);
      bus.gain.exponentialRampToValueAtTime(.026,now+.071);
      bus.gain.linearRampToValueAtTime(.023,now+.41);
      bus.gain.exponentialRampToValueAtTime(.0001,now+.86);
      for(const [i,hz] of [294,370,441].entries()){
        const o=audio.createOscillator(),start=now+i*.018;
        o.type='triangle';o.frequency.setValueAtTime(hz*.94,start);
        o.frequency.exponentialRampToValueAtTime(hz,start+.075);
        o.frequency.exponentialRampToValueAtTime(hz*.991,start+.39);
        o.frequency.exponentialRampToValueAtTime(hz*.92,start+.77);
        o.connect(bus);o.start(start);o.stop(start+.88);
        o.onended=()=>{o.disconnect();if(i===2)finish();};
      }
      return true;
    }
    function tick(time:number){
      raf=0;if(!inside||document.hidden||closed)return;
      const quiet=held(),dt=stamp?Math.min(.11,(time-stamp)/1000):0;
      stamp=quiet?0:time;
      if(!quiet)elapsed.current+=dt;
      // Keep fractional time: resetting a 32/52 ms gate at each paint dropped
      // frames unevenly and limited a 60 Hz device to 30/15 Hz.
      const interval=1000/(inputRef.current.lowGraphics?30:60);
      if(quiet||time-lastPaint>=interval-.6){
        paint();
        lastPaint=quiet?-Infinity:time-lastPaint>=interval*2-.6?time:lastPaint+interval;
        if(++drawn%8===0)view!.dataset.cityFrames=String(drawn);
      }
      const lap=lapNumber();
      if(!inputRef.current.sound)whistlePending=false;
      if(!quiet&&lap!==lastLap){lastLap=lap;whistlePending=inputRef.current.sound;}
      // A slow train download must not lose the first crossing and wait an
      // entire lap. Both recorded and synthesized whistles remain map-only.
      if(!quiet&&whistlePending&&assets.trainReady&&toot())whistlePending=false;
      if(!quiet)queue();
    }
    const size=()=>{
      const w=view.clientWidth,h=view.clientHeight;
      if(!w||!h||closed)return;
      if(w!==cachedW||h!==cachedH){
        cachedW=w;cachedH=h;f=nightFrame(w,h);setFrame(f);
      }
      if(!c)return;
      const low=inputRef.current.lowGraphics;
      const ratio=Math.min(devicePixelRatio||1,low?1.45:2,Math.sqrt((low?800_000:2_600_000)/(w*h)));
      const bw=Math.max(1,Math.round(w*ratio)),bh=Math.max(1,Math.round(h*ratio));
      if(surface.width!==bw||surface.height!==bh){
        surface.width=bw;surface.height=bh;c.setTransform(bw/w,0,0,bh/h,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      }else c.setTransform(bw/w,0,0,bh/h,0,0);
      if(snowContext){
        const ratio=Math.min(1,Math.sqrt((low?340_000:870_000)/(w*h)));
        const sw=Math.max(1,Math.round(w*ratio)),sh=Math.max(1,Math.round(h*ratio));
        if(snow.width!==sw||snow.height!==sh){snow.width=sw;snow.height=sh;}
        snowContext.setTransform(sw/w,0,0,sh/h,0,0);
      }
      syncArt();paint();queue();
    };
    const gesture=()=>{
      if(!inputRef.current.sound||held()||!inside||document.hidden)return;
      try{
        if(!audio){audio=new AudioContext();void preloadWhistle(audio);}
        if(audio.state==='suspended')void audio.resume().catch(()=>{});
      }catch{/* Audio is optional. */}
    };
    const syncAudio=()=>{
      if(held()||!inside||document.hidden||!inputRef.current.sound)pauseAudio();
      else if(audio||navigator.userActivation?.hasBeenActive)gesture();
    };
    const resync=()=>{if(held())stop();syncAudio();size();};
    const onRed=()=>setPrefersReduced(preference.matches);
    const visibility=()=>{if(document.hidden)stop();else queue();syncAudio();};
    const obs=new ResizeObserver(size);obs.observe(view);
    const vis=new IntersectionObserver(x=>{inside=!!x[0]?.isIntersecting;if(inside)queue();else stop();syncAudio();});
    vis.observe(view);document.addEventListener('visibilitychange',visibility);preference.addEventListener('change',onRed);
    const unlockWhistle=(event:Event)=>{if(event.isTrusted)gesture();};
    for(const type of ['pointerup','click','keydown'])
      view.addEventListener(type,unlockWhistle,{passive:true,signal:loadWhistle.signal});
    const tiles={flybyTeam:'santa-flyby-team.webp',flybyGifts:'santa-flyby-gifts.webp',
      hoofWide:'night-hoof-53-wide.webp',hoofTall:'night-hoof-53-tall.webp',
      stationWide:'night-station-53-wide.webp',stationTall:'night-station-53-tall.webp',
      snowWide:'snow-play-wide.webp?v=rolls-3',snowCompact:'snow-play-compact.webp?v=rolls-3'} as const;
    type ImageKey=keyof typeof tiles|'train'|'festival'|'elf'|'courier';
    const artByKey:Partial<Record<ImageKey,HTMLImageElement>>={};
    const loadArt=(key:ImageKey)=>{
      if(artByKey[key]||closed)return;
      const art=new Image();artByKey[key]=art;assets[key]=art;
      art.decoding='async';
      if(key==='train')art.fetchPriority='high';
      else if(key!=='festival')art.fetchPriority='low';
      if(key==='train')art.onerror=()=>{
        art.onerror=()=>{trainSettled=true;syncArt();redraw();};
        if(!closed)art.src=nightAsset('train-night.webp');
      };
      if(key==='festival')art.onerror=()=>{festivalSettled=true;redraw();};
      art.onload=()=>{
        if(closed)return;
        if(key==='train'){
          view.dataset.trainArt='blender';
          view.dataset.trainHeadings=art.naturalWidth===2560&&art.naturalHeight===1920?'64':'16';
          trainSettled=true;trainHasArt=true;syncArt();
        }
        if(key==='festival'){festivalSettled=true;setFestivalReady(true);}
        redraw();
      };
      art.src=key==='train'?nightAsset(trainAtlas):key==='festival'?nightAsset(fairAtlas):
        key==='elf'||key==='courier'?artAsset(key):nightAsset(tiles[key]);
      if(key==='train')startVehicleDepth();
    };
    function redraw(){syncTrainVisibility();if(held())paint();else queue();}
    async function depthRequest<T>(controller:AbortController,read:(signal:AbortSignal)=>Promise<T|undefined>){
      // A hung connection is a real timeout, not a reason to block the map
      // indefinitely or show an unmasked interim train.
      const timer=window.setTimeout(()=>controller.abort(),20000);
      try{return await read(controller.signal);}
      catch{return undefined;}
      finally{clearTimeout(timer);}
    }
    function startVehicleDepth(){
      if(vehicleController)return;
      const controller=vehicleController=new AbortController();
      void depthRequest(controller,signal=>fetchVehicleDepth(nightAsset(vehicleDepth),signal)).then(field=>{
        if(closed||vehicleController!==controller)return;
        assets.vehicleDepth=field;vehicleStatus=field?'native':'fallback';
        if(field)mapView.dataset.trainVehicleDepth='native';
        redraw();
      });
    }
    const syncArt=()=>{
      if(!c||closed)return;
      const plateElement=plateImage.current;
      const plateName=plateElement?.complete&&plateElement.naturalWidth?plateElement.currentSrc.split('/').pop()??'':'';
      const phone=f.plate.width===750;
      const constrained=constrainedPhone(phone);
      if(plateName||!constrained)loadArt('train');
      if(plateName)loadArt('festival');
      if(plateName&&trainSettled){
        // No unused portrait/landscape set. Optional decoration waits until
        // both the exact image and first real train are available.
        loadArt('elf');loadArt('courier');
        loadArt(phone?'hoofTall':'hoofWide');
        loadArt(phone?'stationTall':'stationWide');
        loadArt(festivalLayout(f).openLawns?'snowWide':'snowCompact');
        if(!inputRef.current.reducedMotion){loadArt('flybyTeam');loadArt('flybyGifts');}
      }
      const requested=trainDepthKey(plateName);
      const next=requested===selectedDepth.current&&requested&&phone===requested.endsWith('tall')?requested:undefined;
      if(next===depthWanted)return;
      depthWanted=next;
      depthController?.abort();depthController=undefined;
      assets.trainDepth=undefined;sceneryStatus='loading';
      delete view.dataset.trainDepth;
      if(!next)return;
      // The exact plate is already visible. Resolve its own Z field even
      // if the high-priority color atlas has not finished downloading.
      const controller=depthController=new AbortController();
      void depthRequest(controller,signal=>fetchTrainDepth(next,nightAsset('train-depth-v3-'+next+'-full.bin.gz'),signal)).then(field=>{
        if(closed||depthController!==controller||depthWanted!==next)return;
        assets.trainDepth=field;sceneryStatus=field?'native':'fallback';
        if(field)view.dataset.trainDepth=next;
        redraw();
      });
    };
    refresh.current=resync;size();
    return ()=>{
      closed=true;stop();obs.disconnect();vis.disconnect();document.removeEventListener('visibilitychange',visibility);
      preference.removeEventListener('change',onRed);
      for(const asset of Object.values(artByKey))asset.onload=asset.onerror=null;
      depthController?.abort();vehicleController?.abort();
      loadWhistle.abort();
      if(audio)void audio.close().catch(()=>{});
      refresh.current=()=>{};
    };
  },[]);
  useEffect(()=>refresh.current(),[paused,lowGraphics,reducedMotion,prefersReduced,stars,sound,shops,eggs,spots,loaded]);
  useLayoutEffect(()=>{
    const root=town.current;if(!root||!festivalReady)return;
    const nodes=[...root.querySelectorAll('.town-pin,.town-progress-panel')];
    const measure=()=>{
      const area=root.getBoundingClientRect();
      const obstacle=nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left-area.left,top:r.top-area.top,right:r.right-area.left,bottom:r.bottom-area.top};});
      visitorBounds.current=obstacle;
      setNavigationBounds(old=>JSON.stringify(old)===JSON.stringify(obstacle)?old:obstacle);
      const projection=festivalLayout(frame,obstacle);
      const widgetObstacles=obstacle.slice();
      // The hit rectangles for the two market stalls are known before
      // transitions settle; don't sample stale DOM geometry during a resize.
      for(const shop of stalls){
        const {left,top,width,height}=marketTarget(projection[shop],marketUnit(projection,shop));
        widgetObstacles.push({left:left-width/2,top:top-height/2,right:left+width/2,bottom:top+height/2});
      }
      refresh.current();
      const next=eggLayout(frame,widgetObstacles,projection.u);
      setSpots(before=>JSON.stringify(before)===JSON.stringify(next)?before:next);
      const control=compactEggEntries(next).length?compactEggTarget(frame,widgetObstacles,next):null;
      setCompactControl(before=>before?.left===control?.left&&before?.top===control?.top?before:control);
    };
    const layout=new ResizeObserver(measure);
    layout.observe(root);nodes.forEach(n=>layout.observe(n));
    measure();return ()=>layout.disconnect();
  },[festivalReady,frame]);
  function toggleEgg(id:EggId){
    const target=easterSpots.find(p=>p.id===id);if(!target)return;
    setEggs(before=>({...before,[id]:{on:!before[id].on,at:elapsed.current}}));
    setNotice(eggs[id].on?target.off:target.on);
  }

  function travel(id:Destination){
    const t=performance.now();if(t-lastTravel.current<325)return;
    lastTravel.current=t;onTravel(id);
  }
  const fair=festivalLayout(frame,navigationBounds);
  const compactEntries=compactEggEntries(spots);
  const compactMenu=compactControl&&(()=>{
    // Match the style's 44px trigger and 4px gap; leave room for focus rings.
    const trigger=44,gap=4,edge=4;
    const {left,top}=compactControl;
    const width=Math.min(192,frame.w-2*edge);
    const above=top-edge-gap,below=frame.h-top-trigger-edge-gap;
    const anchorLeft=left+trigger/2<frame.w/2?left:left+trigger-width;
    const menuLeft=Math.max(edge,Math.min(anchorLeft,frame.w-edge-width));
    return {
      up:above>below,
      style:{...compactControl,'--egg-menu-left':(menuLeft-left)+'px',
        '--egg-menu-width':width+'px','--egg-menu-height':Math.max(0,above,below)+'px'} as CSSProperties,
    };
  })();
  const compact=frame.h<305;
  const railHud=shortRailControls(frame.w,frame.h);
  const floatingMidLandscape=!railHud&&frame.plate.width===1640&&frame.w>=680&&frame.w<1150;
  let lowerPinLimit=Infinity;
  if(floatingMidLandscape){
    const half=frame.h>=455?Math.max(106,Math.min(frame.w*.16,frame.w*.27-106)):
      (frame.h<=327?Math.min(68,frame.w*.1125):frame.h<430?Math.min(73,frame.w*.135):Math.min(75,frame.w*.20))+4;
    // In this range the cards are 196 px wide. Keep both lower cards
    // level, including their bottom padding and a physical air gap.
    lowerPinLimit=Math.min(...[-1,1].map(side=>{
      const x=frame.w*.5+side*half;
      return southRailTop(frame,x-100,x+100);
    }))-63;
  }
  const area=plateArea(frame);
  const fade=(a:number,size:number,screen:number,axis:string)=>{
    const start=a>.5?'transparent,#000 10px':'#000';
    const end=a+size<screen-.5?'#000 calc(100% - 10px),transparent':'#000';
    return `linear-gradient(to ${axis},${start},${end})`;
  };
  const masks=[];
  if(area.left>.5||area.left+area.width<frame.w-.5)masks.push(fade(area.left,area.width,frame.w,'right'));
  if(area.top>.5||area.top+area.height<frame.h-.5)masks.push(fade(area.top,area.height,frame.h,'bottom'));
  const plateStyle:CSSProperties=masks.length?{...area,maskImage:masks.join(','),maskComposite:'intersect'}:area;
  return <section ref={town} className="winter-town winter-night" aria-label="Новогодний город"
    data-city-renderer="blender-plate" data-city-plaza="baked" data-city-landscape="night-village"
    data-city-stage={stage} data-city-roads="4" data-city-stars={earned} data-train-carriages="3"
    data-compact-rail-hud={railHud?'yes':undefined} data-city-motion={held?'reduced':'animated'} data-quality={lowGraphics?'low':'full'} data-city-ready={loaded===plate?'yes':'no'}
    data-city-startup={startup?.file===plate?startup.status:'loading'}
    data-market-layout={fair.worldMarket?'world':'compact-fallback'}
    data-cocoa-layout={fair.cocoaNearSanta?'santa-forecourt':'fallback'}
    data-city-visitors={details.extraPeople} data-city-gatherings={details.gatherings.join(' ')}>
    {loaded!==plate&&nightPlatePreviews[plate]&&<img className="night-plate-preview" alt="" aria-hidden="true" draggable={false}
      src={nightPlatePreviews[plate]} style={plateStyle}/>}
    <img key={plate} ref={plateImage} className="night-plate" alt="" aria-hidden="true" draggable={false} fetchPriority="high" src={nightAsset(plate)}
      onLoad={()=>setLoaded(plate)} onError={failPlate}
      style={plateStyle}/>
    <canvas ref={canvas} className="town-actors" aria-hidden="true" data-object="train village santa-flyby"/>
    <canvas ref={snowCanvas} className="town-snowfall" aria-hidden="true"/>
    <nav className="town-destinations" aria-label="Места зимнего города">
      {destinationOrder.map((id,i)=>{
        const d=townLots[id],[label,cap]=names[id];
        const [u,v]=nightProject(frame,d[0],d[1],d[2]);
        // Keep the four destinations seated left/right at very short viewports,
        // never underneath the progress panel or on top of each other.
        const onUpperRow=i<2;
        const upperTrack=nightProject(frame,townLots.santa[0],townLots.santa[1],0)[1];
        const maxUpper=Math.max(16,frame.h-150);
        const minUpper=festivalReady&&!fair.wide ? Math.min(72,maxUpper) : 8;
        const compactUpper=Math.max(minUpper,Math.min(upperTrack,maxUpper));
        let y=compact
          ? onUpperRow?compactUpper:Math.max(compactUpper+39,Math.min(v,frame.h-107))
          : Math.min(Math.max(8,v),Math.max(18,frame.h-134));
        const portraitLane=frame.h>frame.w*1.04&&frame.h>=435;
        const horizontalPair=frame.w>=680&&frame.h>=455;
        const sign=i%2===0?-1:1;
        let x=u;
        // The tall phone camera exposes spare snow beyond the rails. Keep
        // controls there, not over the children, tree or upper procession.
        if(railHud){
          x=frame.w*.5+(i-1.5)*Math.min(153,(frame.w-20)*.25);
          y=frame.h-104;
        }else if(portraitLane){
          const post=frame.top+sceneGeometry(frame).sites.postcard.at[1]*frame.s;
          x=frame.w*(sign<0?.247:.753);
          y=onUpperRow?Math.max(8,Math.min(50,frame.h*.06-12)):
            Math.min(frame.h-155,Math.max(frame.h*.68,post+40));
        }else if(horizontalPair&&frame.w>=1150&&frame.plate.width===1640){
          if(!onUpperRow)y=Math.min(y,fair.y+5.393*fair.u-65);
        }else if(horizontalPair){
          const inwards=Math.max(106,Math.min(frame.w*.16,frame.w*.27-106));
          x=frame.w*.5+sign*inwards;
          if(!onUpperRow)y=Math.min(frame.h-170,fair.y+6.6*fair.u);
        }else {
          // A short landscape still has a protected central band between
          // the deer at camera-left and the letterbox on the right.
          const half=frame.h<=327?Math.min(68,frame.w*.1125):frame.h<430?Math.min(73,frame.w*.135):Math.min(75,frame.w*.20);
          // A very short two-column map needs the central strip for the
          // compact stall targets once the padded progress panel lifts the pins.
          const narrowLandscape=frame.w>=480&&frame.w<535&&frame.h<230;
          x=narrowLandscape ? frame.w*(sign<0?.16:.84) : frame.w*.5+sign*(half+4);
          if(frame.h>=305)y=onUpperRow?Math.min(v,fair.toss.y-64):Math.min(v,frame.h-140);
        }
        if(floatingMidLandscape)y=Math.max(8,Math.min(y,lowerPinLimit-(onUpperRow?57:0)));
        return <button key={id} type="button" className="town-pin" onClick={()=>travel(id)} aria-label={label}
          data-destination={id} style={{'--town-x':x+'px','--town-y':y+'px'} as CSSProperties}>
          <span className="town-pin-dot" aria-hidden="true">{i+1}</span>
          <span className="town-place"><strong>{label}</strong><small>{cap}</small></span>
          <svg className="town-pin-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </button>;
      })}
    </nav>
    {festivalReady && <div className="town-market" role="group" aria-label="Рождественская ярмарка">
      {stalls.map(id => {
        const name = id === 'cocoa' ? 'Какао' : 'Подарки';
        const target = marketTarget(fair[id],marketUnit(fair,id));
        return <button key={id} type="button" className="market-stall" data-stall={id}
          aria-label={'Ларёк «'+name+'»'} aria-pressed={shops[id]} style={target}
          onClick={()=>{
            setShops(previous=>({...previous,[id]:!previous[id]}));
            setNotice(shops[id] ? 'Ларёк «'+name+'» закрыт' : id==='cocoa' ? 'Эльфы угощают ребят горячим какао' : 'Под ёлкой появились подарки');
          }}/>;
      })}
      <span className="visually-hidden" role="status">{notice}</span>
    </div>}
    {spots.length>0&&<div className="town-eggs" role="group" aria-label="Секреты зимнего города">
      {spots.map(spot=>{
        const item=easterSpots.find(p=>p.id===spot.id)!;
        return <button key={spot.id} type="button" className="easter-stall" data-easter={spot.id}
          aria-label={item.label} aria-pressed={eggs[spot.id].on} style={eggTarget(spot)}
          onClick={()=>toggleEgg(spot.id)}/>;
      })}
    </div>}
    {festivalReady&&compactMenu&&compactEntries.length>0&&<details className="easter-compact"
      data-side-y={compactMenu.up?'up':'down'} style={compactMenu.style} onKeyDown={event=>{
        if(event.key!=='Escape'||!event.currentTarget.open)return;
        event.preventDefault();event.stopPropagation();
        event.currentTarget.open=false;
        event.currentTarget.querySelector('summary')?.focus({preventScroll:true});
      }}>
      <summary aria-label="Секреты зимнего города">✧</summary>
      <div role="group" aria-label="Секреты за краем карты" tabIndex={0}>
        {compactEntries.map(p=>
          <button key={p.id} type="button" data-easter={p.id} data-easter-compact aria-pressed={eggs[p.id].on}
            onClick={()=>toggleEgg(p.id)}>{p.label}</button>)}
      </div>
    </details>}
    <div className="town-progress-panel">
      <div className="town-status-content">
        <span className="town-progress-name">{periods[stage]}</span>
        <small className="town-next-star">{next===undefined?'Площадь украшена':'До нового этапа: '+(next-earned)+'\u00a0★'}</small>
      </div>
      <strong className="town-progress-count" aria-label={earned+' из 120 звёзд'}>
        <svg className="town-star-badge" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.43 7.15.93-5.22 4.93 1.38 7.05-6.3-3.52-6.32 3.52 1.38-7.05-5.23-4.93L9 8.23z"/></svg>
        <span>{earned}<small> / 120</small></span>
      </strong>
      {!reducedMotion&&!prefersReduced&&<GameButton iconOnly className="town-pause"
        aria-label={paused?'Возобновить анимацию города':'Приостановить анимацию города'} onClick={()=>setPaused(v=>!v)} aria-pressed={paused}
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paused?'M7 4v16l13-8Z':'M6 4h4v16H6zM14 4h4v16h-4z'}/></svg>}/>}
      <ProgressBar className="town-progress-bar" value={earned} max={120} isLabelHidden label="Украшение главной ёлки"/>
    </div>
  </section>;
}
