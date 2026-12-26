# Memories Wall Domain

This context defines the language for a personal, spatial archive of reflections and memories.

## Memory and wall

**Memory**:
A saved reflection owned by a user, with a title, reflection text, category, visibility, timestamps, and optional attached image.
_Avoid_: Note, post, entry

**Wall**:
A user's personal space where authorized memories are arranged for viewing and revisiting. Phase 1 has one personal wall per user.
_Avoid_: Feed, dashboard

**Placement**:
A memory's position and orientation on a wall, including its freeform or snapped coordinates and its user-selected size.
_Avoid_: Layout, location

**Arrangement**:
The set of placements that determines how memories appear together on a wall. An arrangement can be manually curated or produced by a wall template.
_Avoid_: Sort order, feed order

## Wall templates

**Wall Template**:
A published, system-managed preset that defines a wall's visual treatment and arranges the currently visible and authorized memories. Its visual treatment includes the background, atmosphere, card treatment, and motion behavior; it is presentation data, not memory content.
_Avoid_: Memory template, card template

**Template Visual Treatment**:
The background, atmosphere, depth, card styling, and animation rules published as part of a Wall Template.
_Avoid_: Theme, decoration, effect preset

**Template Motion Style**:
A bounded named motion behavior, such as still, breathe, float, drift, or constellation, that controls ambient movement and transitions in a Wall Template.
_Avoid_: Animation config, Three.js effect, motion parameter

**Book Reading Mode**:
On wide screens, selecting a memory opens it as a journal that flies from its card and flips open: the left page shows the title, category and photo, the right page the details, and ←/→ turn to neighbouring memories. Narrow screens and card arrangement keep the side panel. It is presentation only and never changes memory content.
_Avoid_: Modal, lightbox, detail page

**Scene Change**:
The brief transition when a Template Application moves cards and swaps the background and scene. Each Wall Template also draws an ambient particle scene (paper fibres, embers, stars, pollen, lattice) that follows its scene and the pointer. Calm motion and reduced motion turn these off.
_Avoid_: Theme switch, page transition

**Memory of the Day**:
A memory resurfaced on the wall, preferring the anniversary of the day it was pinned, otherwise a stable pick of a memory at least 30 days old. After a quiet spell the wall also lifts one memory at a time into the light (idle spotlight).
_Avoid_: Recommendation, notification

**Presentation Lane**:
A visual region such as Now, Next, or Later used to organize an arrangement without adding a corresponding concept to the memory.
_Avoid_: Memory state, memory category

**Template Application**:
An explicit, previewed user action that applies a selected wall template's visual treatment and slot arrangement to the current authorized memory set. It creates a reversible arrangement change while retaining the applied template version.
_Avoid_: Template selection, automatic reflow

**Applied Template Version**:
The specific published version of a Wall Template retained by a Wall after application, so its presentation remains stable until the user chooses another version.
_Avoid_: Latest template, live theme

**Wall Presentation**:
The saved visual treatment and applied template version for a Wall, distinct from the Memories and their Arrangement.
_Avoid_: Wall content, display settings

**Decoration Layer**:
A user-toggled, purely additive visual flourish drawn over a Wall's current Template Visual Treatment without altering it. Chosen from a fixed, published catalog, several may be active at once (bounded), and each is a simple on/off with no preview, undo, or intensity control. Selected Decoration Layers persist across Template Applications.
_Avoid_: Effect, effect preset, decoration

**Set Piece**:
A large illustrated object in a Wall Template's scene, such as a balloon bunch. It holds no memory content; tapping it may play a small surprise that saves nothing.
_Avoid_: Sticker, decoration

**Fastener**:
How a Wall Template visually attaches a card to the wall, such as a pin or a balloon string.
_Avoid_: Pin style, attachment

**Arrival**:
The one-time animation when a Wall Template is applied or a new memory joins it. It extends the Scene Change.
_Avoid_: Entrance effect, page transition

## Identity and access

**User**:
The person who owns and uses a personal Wall.
_Avoid_: Account, member, profile

**Email Address**:
The address a User has proven they control and may use to authenticate.
_Avoid_: Registered email, login email

**Verification Challenge**:
A temporary request to prove control of an Email Address using a one-time code.
_Avoid_: OTP, verification token

**Session**:
A revocable period of authenticated access for a User after a Verification Challenge succeeds.
_Avoid_: Login, authentication state

## Access and content

**Visibility**:
The rule controlling who may read a memory. Private is the Phase 1 state; selected-community and public-discovery are later planned states.
_Avoid_: Audience, publication status

**Authorized Memory Set**:
The memories the current user is permitted to read in the active wall or view.
_Avoid_: All memories, public feed

**Memory Image Gallery**:
An ordered collection of up to five images associated with a memory. The first remaining image represents the memory, and every image follows the memory ownership and visibility rules.
_Avoid_: Attached image, remote image, image post

**Category**:
A labeled meaning assigned to a memory, such as Gratitude, Milestone, Growth, Intention, Kindness, Family, or Health.
_Avoid_: Tag, channel
