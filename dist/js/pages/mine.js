import {attach} from '../launch.js'
import {Battle,controlGuide} from '../duel.js'
attach({make:svc=>new Battle(svc),controls:touch=>controlGuide(false,touch)})
