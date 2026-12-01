# Project Background

## Overview

**DomeWatch** is a modular, portable, AI-powered anti-drone security system concept developed for **Maha Hackathon 1.0**, whose theme was *Use of Drones in Disaster Management*. Its aim is to give civilian authorities an affordable way to detect, assess and respond to unauthorised drones, protecting an area with a virtual "dome" of surveillance.

This document describes the **vision and context** of the project. For what is implemented in this repository today, see [features-and-status.md](features-and-status.md) and [architecture.md](architecture.md).

## Problem

Small drones are inexpensive, widely available and hard to spot. They can be misused for unauthorised surveillance, smuggling, disruption of airports and events, or interference with emergency operations. Restricted and sensitive areas need to:

- detect a drone early, before it reaches a protected zone;
- tell drones apart from birds and other objects;
- assess the threat level;
- respond in a targeted way that does not disrupt legitimate communications;
- keep working in remote or disaster-hit areas without reliable connectivity;
- communicate alerts clearly to operators and field personnel who may speak different languages.

Most existing counter-drone systems are expensive, fixed-site and military-oriented, leaving civilian and disaster-management users underserved.

## Vision

The original DomeWatch concept combines:

| Pillar | Intent |
|---|---|
| **Visual detection** | A YOLOv8 object-detection model analysing camera feeds in real time |
| **AI + RF fusion** | Combining visual detections with RF signal analysis of drone control links to improve confidence and reduce false alarms |
| **Targeted RF countermeasures** | Disrupting only the identified drone's control frequencies rather than broad-spectrum jamming |
| **Offline edge processing** | Running inference on portable edge hardware so the system works without internet access |
| **Multilingual communication** | Indian-language alerts and interfaces via Bhashini, India's national language-translation platform |
| **Civilian focus** | Security for public events, critical infrastructure and campuses, and support for disaster-management operations |

## Intended use cases

- Perimeter security for critical infrastructure and restricted facilities
- Airport and airspace monitoring
- Crowd and public-event safety
- Border and sensitive-zone surveillance
- Disaster-management zones, where unauthorised drones can hamper rescue operations

## What was built

During the hackathon the team produced:

- **The DomeWatch operator console**, a React web application that demonstrates the end-to-end operator experience: detection systems, threat level, surveillance map, alerts, countermeasure controls, analytics, operator roles and a language selector (English, Hindi, Marathi; translated UI content has not been added yet). Many of its panels use simulated data to illustrate the intended workflow.
- **A YOLOv8 drone-detection component**, originally kept in a separate repository. Its source was never included here; the empty pointer to it was removed in December 2026. Visual detection has since been restored with a new DomeWatch-owned backend (see below).
- **Indian-language translation experiments** with AI4Bharat IndicTrans2 (Hindi, English and Marathi) in `bhasini_translate/`, as groundwork for multilingual alerts.

RF analysis, RF countermeasures, edge deployment and Bhashini API integration remain part of the roadmap and are not implemented in this repository.

## YOLOv8 restoration (December 2026)

Visual detection was restored as a working feature: `backend/` is a FastAPI service that serves an existing YOLOv8s UAV checkpoint from the author's separate UAV detection research project (trained on the DUT Anti-UAV detection subset; not retrained for DomeWatch), and the console's image, live-camera and video pages now run real detection against it. See [architecture.md](architecture.md) and [backend/models/PROVENANCE.md](../backend/models/PROVENANCE.md).

## Achievements

| Event | Result |
|---|---|
| **Maha Hackathon 1.0**, theme *Use of Drones in Disaster Management* | 🥈 Runner-Up, ₹1 lakh prize |
| **Bharat Shiksha Expo Hackathon** | 🏆 Winning project (the same DomeWatch project) |

## Repository history

| Date | Change |
|---|---|
| April 2025 | Initial commit of the operator console (Lovable-generated React app); backend-connected detection component and API client added; theme and language controls added |
| August 2025 | IndicTrans2 translation experiments added under `bhasini_translate/` |
| December 2025 | README updates |
| November 2026 | Maintenance pass: documentation rewritten, repository hygiene (see [repository-maintenance.md](repository-maintenance.md)) |
| December 2026 | YOLOv8 detection restored (FastAPI backend, image / camera / video detection), documentation and CI updated, obsolete submodule pointers removed, screenshots refreshed |

## Team

The same four-member team built DomeWatch for both hackathons:

| Member | Role |
|---|---|
| **Sneha** ([@Sneha73685](https://github.com/Sneha73685)) | Team Lead, System Integration and Coordination |
| **Sarthak Rawat** | Backend and APIs |
| **Ameya Khyati** | Frontend Development |
| **Param Saxena** | AI/ML Development |
