import {attach} from '../launch.js'
import {ClassicBattle,classicGuide} from '../classic/battle.js'
import {village} from '../shell/village.js'
attach({make:svc=>{svc.sound.theme('party');return new ClassicBattle(svc)},controls:classicGuide,backdrop:village})
