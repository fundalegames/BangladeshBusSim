\# BangladeshBusSim — Next-Generation Graphics \& Gameplay Overhaul



\## 1. Project objective



Transform the existing BangladeshBusSim project into a visually spectacular, atmospheric, highly detailed and satisfying arcade bus simulator.



Baseline repository:

https://github.com/fundalegames/BangladeshBusSim



The objective is a comprehensive overhaul of the existing project, following the philosophy of the DaleHaul overhaul: significantly improve graphics, environmental fidelity, rendering techniques, vehicle physics, particle effects and gameplay while retaining the original identity of the game.



The visual direction should be a rugged, humid, polluted, rain-soaked Bangladesh during a dramatic golden-orange sunset. The environment should feel dense, weathered, wet, vibrant, atmospheric and alive.



Do not simply apply a colour filter to the existing game. Implement actual rendering, shader, material, environmental and gameplay improvements.



Before implementation:



\- Inspect the entire existing repository.

\- Identify the rendering engine, physics system, shaders, asset pipeline, world generation and vehicle controller.

\- Determine which advanced rendering techniques are supported natively and which require custom implementations.

\- Preserve existing functional gameplay, controls and infrastructure.

\- Implement the overhaul directly rather than merely producing a development plan.

\- Test each major subsystem before moving on.



\## 2. Cinematic orange sunset and atmospheric sky



Completely replace the existing blue sky with a beautiful, highly atmospheric sunset sky.



The sky should evoke the humid, polluted atmosphere of Bangladesh, combining warm sunset illumination with thick industrial smog.



Implement:



\- Deep orange, amber, golden-yellow and dusty reddish atmospheric gradients.

\- A large, visually striking sun partially obscured by atmospheric haze.

\- Thick, layered clouds with substantial visual depth.

\- Procedurally generated cloud formations using layered fractal noise, FBM and Worley noise where appropriate.

\- Slowly moving cloud layers at different altitudes.

\- Volumetric or volumetric-style cloud shading.

\- Warm sunlight scattering through cloud formations.

\- Silver and golden cloud-edge illumination.

\- Atmospheric Mie and Rayleigh scattering where supported.

\- Soft directional sunlight and shadows.

\- HDR sunlight with controlled emissive bloom.

\- Atmospheric perspective that gradually blends distant scenery into the orange haze.

\- ACES filmic tone mapping or an equivalent filmic HDR pipeline.



The sky must have visual complexity, depth and natural colour variation. Avoid flat orange backgrounds, simplistic gradient-only skyboxes and repetitive cloud textures.



The intended result is a beautiful but heavily polluted tropical sunset.



\## 3. Thick volumetric smog and rolling ground fog



Introduce a substantial atmospheric fog system throughout the entire environment.



The fog should be visibly three-dimensional, dynamic and layered rather than a simple distance-based colour fade.



Implement:



\- Thick volumetric atmospheric smog.

\- Low-lying fog rolling across roads, fields, rivers and marshlands.

\- Height-dependent fog density.

\- Procedural 3D noise for irregular fog formations.

\- Animated noise fields and wind-driven fog movement.

\- Multiple fog layers with different densities and movement speeds.

\- Volumetric light scattering.

\- Anisotropic forward scattering around the sun.

\- Visible sunlight shafts and god rays passing through the fog.

\- Shadow-aware volumetric lighting where feasible.

\- Warm orange and golden illumination within the fog.

\- Cooler, muted fog in shadowed regions.

\- Natural transitions between clear foregrounds and heavily obscured distant scenery.



Use ray-marched volumetric fog, froxel-based volumetrics or an efficient equivalent depending on the rendering engine.



The fog should interact convincingly with the sun, buildings, vegetation and terrain.



Maintain sufficient visibility for driving. The atmosphere should be dense and dramatic without becoming a uniform opaque screen.



\## 4. Advanced rendering and post-processing pipeline



Upgrade the entire rendering pipeline to achieve a coherent cinematic appearance.



Incorporate the following techniques wherever technically applicable:



\- Physically based rendering (PBR).

\- Normal mapping.

\- Roughness mapping.

\- Ambient occlusion maps.

\- Screen-space ambient occlusion.

\- Procedural material variation.

\- Soft directional shadows.

\- Cascaded shadow maps where supported.

\- Contact shadows.

\- HDR rendering.

\- Emissive materials.

\- Selective bloom.

\- ACES filmic tone mapping.

\- Physically plausible Fresnel reflections.

\- Rim lighting.

\- Planar reflections.

\- Water caustics.

\- Subsurface scattering or transmission approximations for appropriate materials.

\- Volumetric fog and light scattering.

\- High-quality anti-aliasing.

\- Subtle cinematic colour grading.

\- Optional speed-dependent motion blur.



All effects must work together coherently.



Avoid excessive bloom, oversaturated colours, crushed blacks, excessive motion blur and unrealistic plastic-looking surfaces.



The image should retain strong contrast, readable detail and a beautiful warm cinematic atmosphere.



\## 5. Completely overhaul road surfaces



Transform the existing roads into severely weathered, damaged and rugged Bangladeshi asphalt roads.



The road surface should look old, heavily used, uneven, rain-soaked and poorly maintained.



Implement:



\- Deep branching asphalt cracks.

\- Large interconnected fracture networks.

\- Fine secondary cracks.

\- Exposed gravel and aggregate.

\- Damaged asphalt edges.

\- Patched road sections.

\- Mud accumulation.

\- Dirt, tyre marks and oil stains.

\- Irregular road discolouration.

\- Procedurally distributed surface damage.

\- Multiple scales of procedural noise to eliminate visible texture repetition.



Use advanced material techniques:



\- High-frequency normal mapping.

\- Detailed roughness maps.

\- Ambient occlusion within cracks and depressions.

\- Height maps.

\- Parallax occlusion mapping where supported.

\- Actual geometric displacement for major road damage where practical.

\- Wetness masks.

\- Physically based specular reflections.



Cracks should appear genuinely recessed into the road rather than simply painted black lines.



Roads must respond beautifully to low-angle sunlight, with rough asphalt contrasting against smooth wet surfaces.



\## 6. Large reflective road puddles



Introduce large, irregular puddles spanning significant portions of the road.



Some puddles should extend across entire lanes, making the roads appear recently flooded by tropical rainfall.



Implement:



\- Procedurally generated puddle masks with irregular organic boundaries.

\- Large interconnected puddles.

\- Smaller puddles within cracks and potholes.

\- Wet asphalt surrounding puddle edges.

\- Real-time planar reflections of the sky, sun, buildings, vegetation and other supported scene objects.

\- Fresnel-dependent water reflections.

\- Animated water normal maps.

\- Subtle wind-driven ripples.

\- Water depth-based colour variation.

\- Light absorption and scattering approximations.

\- Refraction where supported.

\- Caustics in suitable shallow, sufficiently clear water.

\- Smooth transitions between dry asphalt, damp asphalt and standing water.



When the bus drives through puddles:



\- Generate large tyre-driven water splashes.

\- Emit hundreds of small water droplets where performance allows.

\- Generate directional water spray behind the wheels.

\- Scale splash intensity with speed and water depth.

\- Generate expanding surface ripples.

\- Add fine mist and spray particles.

\- Illuminate droplets using the surrounding sunset lighting.

\- Apply gravity, drag and natural particle lifetimes.



The puddles should be one of the most visually impressive features of the road environment.



\## 7. Potholes, bumps and physically uneven roads



Introduce actual physical road deformation rather than relying exclusively on visual textures.



Implement:



\- Deep potholes.

\- Raised asphalt patches.

\- Uneven road sections.

\- Broken road edges.

\- Small ridges and depressions.

\- Occasional larger bumps capable of launching the bus into the air at high speed.



Ensure that the collision geometry corresponds to major visible road damage.



The bus suspension should react dynamically when driving over these features.



Depending on speed and impact angle, the bus should:



\- Bounce.

\- Pitch forwards or backwards.

\- Roll slightly sideways.

\- Experience suspension compression and rebound.

\- Lose tyre contact temporarily.

\- Gain noticeable airtime when hitting major bumps at high speed.



Use procedural noise and carefully distributed road damage to create variety without making the road impossible to drive on.



Prevent physics tunnelling, unstable collisions and uncontrolled vehicle jitter.



\## 8. Bangladeshi wetlands, rivers and marshlands



Comprehensively improve the surrounding terrain to resemble the lush, low-lying, riverine and frequently waterlogged landscapes of Bangladesh.



Introduce:



\- Large rivers running alongside roads.

\- Lakes and ponds.

\- Flooded agricultural fields.

\- Marshlands.

\- Waterlogged grasslands.

\- Muddy riverbanks.

\- Drainage channels.

\- Dense tropical vegetation.

\- Reeds and aquatic plants.

\- Rice fields.

\- Irregular terrain formations.

\- Distant tree lines disappearing into the smog.



Water surfaces should use:



\- Real-time planar reflections.

\- Fresnel reflections.

\- Multi-layer animated normal maps.

\- Procedural wave generation.

\- Depth-dependent absorption and scattering.

\- Refraction where appropriate.

\- Sediment-rich water colour variation.

\- Shallow-water caustics where physically appropriate.

\- Shoreline foam and ripples.

\- Soft intersections between terrain and water.

\- Sunset highlights and specular reflections.

\- Reflections of the volumetric atmosphere and cloud formations where supported.



Water should look reflective, humid, natural and environmentally appropriate rather than like a flat blue plane.



Use shared or selectively updated reflection render targets to maintain performance.



\## 9. Environmental detail and vegetation



Significantly increase environmental richness and visual density.



Add culturally and geographically appropriate details, including:



\- Tropical trees.

\- Banana plants.

\- Palm trees.

\- Dense roadside grass.

\- Bushes and shrubs.

\- Rice paddies.

\- Weathered roadside barriers.

\- Electrical poles and cables.

\- Roadside signs.

\- Small shops and market stalls.

\- Corrugated metal structures.

\- Concrete walls.

\- Drainage ditches.

\- Scattered debris.

\- Weathered roadside infrastructure.



Use procedural placement with natural clustering, scale variation, rotation variation and biome-dependent density.



Vegetation should incorporate:



\- Detailed normal maps.

\- Roughness variation.

\- Ambient occlusion.

\- Wind-driven vertex animation.

\- Subsurface scattering or thin-leaf light transmission.

\- Warm backlighting from the setting sun.

\- Soft directional shadows.

\- Natural colour variation.

\- Distance-based level of detail.

\- GPU instancing where available.



The world should feel dense and lived-in without appearing randomly cluttered.



\## 10. Building and environmental material overhaul



Upgrade virtually every visible surface in the game.



Buildings should no longer look like simplistic, flat-coloured geometry.



Create or improve materials for:



\- Weathered concrete.

\- Exposed brick.

\- Rusted corrugated metal.

\- Painted plaster.

\- Old wood.

\- Glass.

\- Mud.

\- Gravel.

\- Asphalt.

\- Vegetation.

\- Roadside infrastructure.



Implement:



\- Detailed normal mapping.

\- Roughness mapping.

\- Ambient occlusion mapping.

\- Height and displacement mapping where appropriate.

\- Procedural weathering.

\- Dirt accumulation.

\- Water stains.

\- Moss and algae growth.

\- Peeling paint.

\- Rust.

\- Surface imperfections.

\- Edge wear.

\- Wetness variation.



Use world-space or triplanar texture mapping where useful to prevent stretching and obvious repetition.



Building windows and wet metal surfaces should reflect the surrounding sunset appropriately.



Introduce selective emissive lighting from shops, windows and roadside lamps, with subtle bloom and atmospheric scattering.



\## 11. Bus visual overhaul



Improve the visual fidelity of the existing bus while preserving its recognisable identity.



Implement:



\- Physically based vehicle paint.

\- Detailed surface normal maps.

\- Roughness variation.

\- Dirt and mud accumulation.

\- Weathered bodywork.

\- Subtle scratches.

\- Metallic components.

\- Reflective windows.

\- Fresnel reflections.

\- Ambient occlusion around body panels and mechanical components.

\- Realistic tyre materials.

\- Detailed wheel shading.

\- Soft contact shadows beneath the vehicle.

\- Warm sunset rim lighting.

\- Emissive headlights, brake lights and other existing vehicle lights.



The bus should visually belong in the wet, rugged environment rather than appearing artificially clean or disconnected from the lighting.



\## 12. Dynamic bus exhaust and smoke



Add a convincing exhaust particle system attached to the appropriate exhaust location.



Implement:



\- Dark diesel exhaust smoke.

\- Procedural particle variation.

\- Turbulent particle movement.

\- Expanding smoke formations.

\- Animated opacity.

\- Wind influence.

\- Speed-dependent smoke trails.

\- Engine-load-dependent emission rates.

\- Thicker smoke during hard acceleration.

\- Reduced smoke during cruising and idling.

\- Soft particle intersections with the environment.

\- Atmospheric lighting and scattering approximations.

\- Optional heat distortion around the exhaust.



Smoke should drift naturally behind the moving bus and gradually disperse into the surrounding smog.



Avoid repetitive circular particles or obvious billboard edges.



\## 13. Bus movement, suspension and handling overhaul



Make the bus significantly more responsive, satisfying and entertaining to drive.



The existing turning response is too slow. Improve it substantially.



Implement:



\- Faster steering response.

\- Increased steering authority.

\- Improved steering interpolation.

\- Speed-sensitive steering.

\- Responsive acceleration.

\- Predictable braking.

\- Dynamic suspension.

\- Body roll during cornering.

\- Forward pitch during braking.

\- Rearward pitch during acceleration.

\- Suspension compression and rebound.

\- Subtle engine vibration.

\- Procedural body shaking on rough roads.

\- Dynamic wheel movement.

\- Surface-dependent traction.

\- Reduced traction on wet surfaces where appropriate.



The bus should feel heavy and powerful, but not sluggish or frustrating.



Aim for an arcade-simulation hybrid rather than a strictly realistic commercial bus simulator.



Keep normal driving controllable while allowing exaggerated and entertaining behaviour at extreme speeds.



Separate visual chassis movement from the underlying physics where necessary to prevent unstable simulation.



\## 14. Nitrous oxide boost system



Introduce a powerful arcade-style nitrous boost ability.



This should be one of the most exciting gameplay additions.



Use a configurable boost input, defaulting to Left Shift if it does not conflict with existing controls.



While nitrous is active:



\- Massively increase acceleration.

\- Significantly increase maximum vehicle speed.

\- Apply powerful forward acceleration forces.

\- Allow the bus to gain substantial airtime when hitting bumps, potholes and uneven terrain.

\- Introduce increased suspension movement.

\- Increase the sensation of speed.

\- Preserve enough steering control to make boosting enjoyable.



\### Nitrous flame rendering



Generate enormous, spectacular blue exhaust flames from the rear of the bus.



Implement:



\- Bright white-hot flame cores.

\- Electric-blue inner flames.

\- Cyan outer flame regions.

\- Subtle violet flame edges.

\- Layered procedural flame shaders.

\- Animated turbulence and noise.

\- Dynamic flame length based on boost intensity.

\- HDR emissive materials.

\- Strong selective bloom.

\- Glowing blue particles.

\- Trailing sparks.

\- Heat distortion.

\- Dynamic blue illumination on nearby bus surfaces.

\- Blue light reflecting in road puddles and wet asphalt where supported.

\- Blue light scattering into surrounding fog and smoke.



Use ambient occlusion on surrounding vehicle geometry, not on the luminous flame itself.



The flame must feel energetic, turbulent and powerful rather than like a static blue cone.



\### Boost feedback



Add:



\- Smooth camera FOV expansion.

\- Subtle speed-dependent camera vibration.

\- Optional radial motion blur.

\- Increased wind and engine feedback.

\- A visually polished nitrous meter.

\- Configurable boost duration, consumption and recharge.

\- Smooth visual transitions when activating and deactivating nitrous.



Expose an optional unlimited boost mode for development and sandbox gameplay.



The contrast between the electric-blue nitrous flames and the orange sunset should be visually spectacular.



\## 15. Collision effects and dynamic spinouts



Make collisions feel impactful, dramatic and visually satisfying.



Whenever the bus collides with another solid object, generate effects based on collision position, direction, material and impact severity.



Implement:



\- Large bursts of glowing orange and golden sparks for appropriate metal impacts.

\- White-hot spark cores.

\- HDR emissive particle materials.

\- Selective bloom.

\- Long, thin spark trails.

\- Directional particle emission.

\- Randomised particle velocity.

\- Gravity and drag.

\- Particle bouncing where practical.

\- Natural cooling and colour transitions.

\- Dust and debris particles.

\- Smoke bursts for stronger impacts.

\- Brief local illumination from intense sparks.

\- Reflections of bright collision effects on nearby wet surfaces where supported.



The particles should erupt directly from the actual collision contact point.



\### Collision physics



For meaningful impacts:



\- Apply a proportional rotational impulse.

\- Cause a slight sideways spinout.

\- Introduce body roll and suspension movement.

\- Temporarily disrupt vehicle stability.

\- Reduce speed according to impact severity.

\- Apply brief camera shake.



High-speed collisions should produce more dramatic effects than minor scrapes.



Ensure that spinouts remain recoverable and do not result in endless uncontrolled rotation.



Use collision thresholds, cooldowns and particle pooling to prevent repeated contact from continuously generating excessive effects.



\## 16. Camera and cinematic feedback



Improve the camera to complement the new vehicle physics and graphical effects.



Implement:



\- Smooth chase-camera movement.

\- Spring-based camera damping.

\- Velocity-dependent camera positioning.

\- Subtle camera inertia.

\- Dynamic FOV based on vehicle speed.

\- Suspension-related camera movement.

\- Controlled impact shake.

\- Increased speed feedback during nitrous.

\- Smooth camera behaviour during airtime.

\- Natural recovery after collisions.

\- Camera collision avoidance.



Avoid excessive camera shaking or disorienting movement.



The camera should communicate the weight, speed and power of the bus while keeping the environment clearly visible.



\## 17. Procedural generation and visual variation



Use procedural techniques extensively to prevent the environment from appearing repetitive.



Incorporate where appropriate:



\- Perlin noise.

\- Simplex noise.

\- Worley noise.

\- Fractal Brownian motion.

\- Domain warping.

\- Multi-scale noise.

\- Procedural masks.

\- World-space texture variation.

\- Seeded randomisation.



Apply these techniques to:



\- Clouds.

\- Fog.

\- Asphalt cracks.

\- Road damage.

\- Potholes.

\- Puddles.

\- Water ripples.

\- Terrain.

\- Vegetation distribution.

\- Building weathering.

\- Exhaust smoke.

\- Nitrous flames.

\- Particle effects.



Use multiple scales of detail so that surfaces remain interesting both at a distance and close to the camera.



\## 18. Performance and scalability



Do not sacrifice the entire game's performance for visual quality.



Implement appropriate optimisation strategies:



\- GPU instancing.

\- Frustum culling.

\- Distance-based culling.

\- Level-of-detail systems.

\- Particle pooling.

\- Texture atlases.

\- Shared materials.

\- Efficient shader variants.

\- Adaptive volumetric sampling.

\- Half-resolution volumetric rendering where appropriate.

\- Temporal accumulation where supported.

\- Configurable reflection resolution.

\- Selective planar reflection updates.

\- Shadow distance optimisation.

\- Dynamic particle budgets.



Provide graphics quality presets:



\- Low

\- Medium

\- High

\- Ultra

\- Cinematic



The Cinematic preset should prioritise maximum visual fidelity.



Lower presets should retain the same artistic direction while reducing expensive rendering features.



Avoid unnecessary dependencies and ensure that new systems integrate properly with the existing engine.



\## 19. Implementation order



Execute the overhaul in logical stages:



1\. Repository inspection and rendering architecture assessment.

2\. HDR lighting, tone mapping and post-processing.

3\. Sunset sky and procedural clouds.

4\. Volumetric fog and atmospheric scattering.

5\. Road materials and procedural damage.

6\. Physical potholes and road deformation.

7\. Reflective puddles and water interaction.

8\. Rivers, lakes and marshlands.

9\. Vegetation and environmental detail.

10\. Building and surface material improvements.

11\. Bus materials and exhaust.

12\. Vehicle handling and suspension.

13\. Nitrous boost and flame effects.

14\. Collision particles and spinout physics.

15\. Camera and gameplay feedback.

16\. Performance optimisation and regression testing.



Do not stop after completing only the first few stages.



Maintain a development checklist and track completed, partially completed and outstanding features.



\## 20. Final acceptance criteria



The finished game should deliver the following experience:



A heavy, weathered Bangladeshi bus driving along severely cracked, flooded asphalt roads through lush tropical wetlands under a dramatic orange sunset.



Thick volumetric smog rolls across the landscape. Golden sunlight penetrates the atmosphere, illuminating clouds, vegetation, buildings and reflective water.



Large puddles mirror the environment. The bus generates enormous water splashes as it drives through them.



Every major surface contains meaningful material detail, weathering, normal mapping and roughness variation.



The bus shakes, bounces and responds dynamically to damaged roads.



Activating nitrous produces enormous glowing electric-blue flames, illuminating the surrounding fog and wet surfaces as the bus accelerates dramatically and potentially launches into the air over uneven terrain.



Collisions produce spectacular glowing sparks and satisfying, recoverable spinouts.



The overall experience should feel cinematic, atmospheric, visually rich, technically ambitious and extremely entertaining.



Prioritise actual working implementations over superficial approximations.



Do not leave placeholder effects, empty shader implementations, disconnected systems or unfinished TODOs while claiming that features are complete.



Where the existing engine cannot support a requested technique directly, implement the closest practical alternative and document the limitation.



Build, run and test the project using its existing development workflow. Fix compilation errors, rendering errors, shader errors, physics regressions and broken controls introduced by the overhaul.



At completion, provide a summary of implemented features, modified files, new controls, graphics settings, performance measurements where available and any remaining technical limitations.



Begin by inspecting the repository, then proceed with implementation.

