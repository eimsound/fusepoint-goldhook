import {attach} from '../launch.js'
import {ClassicBattle,classicGuide} from '../classic/battle.js'
import {village} from '../shell/village.js'
attach({make:svc=>new ClassicBattle(svc),controls:classicGuide,backdrop:village})
