import { install_packwiz_content } from "./install_mods"
import { get_safe_mod_list } from "./mod_list"
import { resource_pack_list } from "./resource_pack_list"

/**
 * Generate the _safe packwiz pack in-place.
 *
 * This intentionally reuses upstream's own safe-list logic:
 * get_safe_mod_list() filters out every mod whose category is "cheating".
 * install_packwiz_content() then rebuilds mods/ and resourcepacks/ from
 * that filtered list, which also regenerates index.toml and pack.toml.
 *
 * Unlike manual_build.ts --safe, this does not export a .mrpack and does
 * not need a Modrinth release/tag. The resulting pack.toml can be served
 * directly to packwiz-installer-bootstrap.
 */
async function generate_safe_pack(): Promise<void> {
  const safe_mod_list = get_safe_mod_list()

  // Ryan's additions on top of upstream's safe list.
  // Controlify adds controller support for Steam Deck use; its required
  // dependencies (Fabric API, YACL) are already in the safe pack.
  const extra_mods = [
    {
      identifier: "controlify",
      category: "useful",
      method: "modrinth"
    }
  ] as const

  for (const extra_mod of extra_mods) {
    if (!safe_mod_list.some((mod) => mod.identifier === extra_mod.identifier)) {
      safe_mod_list.push({ ...extra_mod })
    }
  }

  const result = await install_packwiz_content(safe_mod_list, resource_pack_list)

  const installed = new Set<string>()
  for (const mod of result.successful) {
    installed.add(mod.identifier)
  }
  for (const mod of result.alternative_installed) {
    installed.add(mod.identifier)
    installed.add(mod.alternatives[0].identifier)
  }

  console.log()
  console.log("=".repeat(80))
  console.log("SAFE PACK GENERATION SUMMARY")
  console.log("=".repeat(80))
  console.log(`Successfully installed: ${result.successful.length} mods`)

  if (result.alternative_installed.length > 0) {
    console.log(`Installed alternatives: ${result.alternative_installed.length} mods`)
    for (const mod of result.alternative_installed) {
      console.log(`   - ${mod.identifier} -> ${mod.alternatives[0].identifier}`)
    }
  }

  if (result.failed.length > 0) {
    console.log(`Failed or unavailable for this Minecraft version: ${result.failed.length} mods`)
    for (const mod of result.failed) {
      console.log(`   - ${mod.identifier}`)
    }
  }

  const essential_mods = ["fabric-api", "sodium", "controlify", "no-chat-reports"]
  const missing_essential = essential_mods.filter((identifier) => !installed.has(identifier))

  if (missing_essential.length > 0) {
    console.error(`Essential safe-pack mods failed to install: ${missing_essential.join(", ")}`)
    process.exit(1)
  }

  console.log("Safe pack generated successfully.")
}

generate_safe_pack().catch((error) => {
  console.error("Safe pack generation failed.")
  console.error(error)
  process.exit(1)
})
