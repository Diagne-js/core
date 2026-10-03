/// <reference types="vite/client" />

import { createRouter, type RouteModule } from '../core/router'
import '../index.css'

const router = createRouter({
	routes: import.meta.glob<RouteModule>('./routes/**/*.di'),
	target: '#app'
})

void router.start()