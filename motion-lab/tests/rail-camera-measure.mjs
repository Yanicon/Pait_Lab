import {build} from 'esbuild';
const {outputFiles}=await build({
  stdin:{contents:"export * from './src/christmas/city/nightSceneData';export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/nightLife';",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,
});
export const scene=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const {rail,NIGHT_LAP,initialPhase,nightCar,nightProject}=scene;
const length=rail.reduce((d,[x,y],i)=>{const [a,b]=rail[(i+1)%rail.length];return d+Math.hypot(x-a,y-b)},0);
export function cropStats(f,left=0,top=0){
  const hz=60, outside=[];
  let engineOffscreen=0;
  for(let i=0;i<NIGHT_LAP*hz;i++){
    let any=false;
    for(let j=0;j<4;j++){
      const p=nightCar(length*(initialPhase+i/NIGHT_LAP/hz)-j*1.91);
      let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;
      for(const a of [-1.12,1.12])for(const b of [-.47,.47])for(const z of [.118,1.56]){
        const [x,y]=nightProject(f,p.x+a*p.dx-b*p.dy,p.y+a*p.dy+b*p.dx,z);
        L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);
      }
      const visible=R>left&&L<left+f.w&&B>top&&T<top+f.h;
      if(j===0&&!visible)engineOffscreen++;
      any||=visible;
    }
    outside.push(!any);
  }
  const spans=[];
  for(let i=0;i<outside.length;i++) if(outside[i]&&!outside[(outside.length+i-1)%outside.length]){
    let count=0;
    while(count<outside.length&&outside[(i+count)%outside.length])count++;
    spans.push({at:i/hz,seconds:count/hz});
  }
  return {spans,total:outside.filter(Boolean).length/hz,longest:Math.max(...spans.map(s=>s.seconds),0),engineOffscreen:engineOffscreen/hz};
}
