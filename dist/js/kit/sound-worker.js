import {sampleData} from './sound.js'

self.onmessage=({data:names})=>{
  for(const name of names){
    const pcm=sampleData(name)
    if(pcm)self.postMessage({name,pcm},[pcm.buffer])
  }
  self.postMessage(null)
}
