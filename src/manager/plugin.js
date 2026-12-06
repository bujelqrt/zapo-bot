/**
 * @import {PluginWA} from "../type/plugin.js"
 */

import { readdir } from "node:fs/promises"
import { join} from "node:path"
import { pathToFileURL, fileURLToPath } from "node:url"

const PLUGIN_PATH = "./src/plugins"

class PluginManager {
    /**@type {Map<string, PluginWA} */
    map = new Map()

    /**@type {PluginWA[]} */
    array = new Array()

    counter = 0

    load = async () => {
        this.map.clear()
        this.array.length = 0
        
        this.counter++
        const dirent = await readdir(PLUGIN_PATH, {
            withFileTypes: true
        })

        const urlPaths = dirent
            .filter(e => e.isFile() && e.name.endsWith('.js'))
            .map(e => join(e.parentPath, e.name))
            .map(path => pathToFileURL(path).href + `?counter=${this.counter}`)

        // plugin load
        for (const urlPath of urlPaths) {
            try {
                const module = await import(urlPath)
                /**@type {PluginWA} */
                const plugin = module.default
                plugin.path = fileURLToPath(urlPath)
                this.array.push(plugin)
                
                // register map
                for(const command of plugin.commands){
                    this.map.set(command, plugin)
                }

            } catch (e) {
                console.error(`Gagal load plugin ${e.message}\n`, urlPath, e)
            }
        }

    }
    
    /**
     * 
     * @param {string} command 
     * @returns {PluginWA|undefined}
     */
    get = (command) => this.map.get(command)
}

const pluginManager = new PluginManager()
await pluginManager.load()

export { pluginManager }
