---
title: "ML system design for self-driving: the perception-to-control stack and predicting jaywalking pedestrians"
date: 2026-12-18
summary: "How an autonomous vehicle turns camera, LiDAR and radar data into perception, behavior prediction, planning and control, and how to design a system that predicts whether a pedestrian is about to jaywalk."
tags: [system-design, autonomous-vehicles, computer-vision, object-detection]
topic: system-design
source_id: "github:alirezadir/aimlinterviews/self-driving"
source_url: "https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-av.md"
source_type: article
source_title: "AIMLInterviews: self-driving cars and pedestrian jaywalking prediction"
source_author: "Alireza Dirafzoon"
---

*Lesson from the article [AIMLInterviews: self-driving cars and pedestrian jaywalking prediction](https://github.com/alirezadir/AIMLInterviews/blob/main/src/MLSD/mlsd-av.md) by Alireza Dirafzoon.*

Autonomous driving questions come up in ML system design interviews at robotics and AV companies, and they test a different skill set from recommenders: sensor fusion, real-time vision models and safety-driven evaluation. Alireza Dirafzoon's AIMLInterviews guide covers the AV stack and then works one full design: predicting whether a pedestrian is about to jaywalk.

## Sensors and their trade-offs

- **Cameras** support classification, segmentation and localization, but struggle at night and in fog or heavy rain.
- **LiDAR** measures distance with lasers and produces a 3D point cloud, so it works in the dark, but rain and fog still add noise.
- **Radar** uses radio waves and works in any weather, but it is very noisy (it needs thresholding and FFT clean-up), has low spatial resolution and can interfere with other radio systems.
- **Audio** can add cues such as sirens.

## The stack

```text
 sensors ─▶ perception ─▶ behavior prediction ─▶ planning ─▶ control
 (camera,    (detect, track,  (where will each       (choose and   (accelerate,
  LiDAR,      localize,        agent be next?)         validate a     brake, steer)
  radar)      segment)                                 trajectory)
```

Some tasks must finish in a few milliseconds and others in tens of milliseconds, so latency is a design constraint at every stage.

**Perception** turns raw sensor data into an understanding of the world. For 2D object detection, **two-stage detectors** (R-CNN, Fast R-CNN, Faster R-CNN, R-FCN) first propose regions and then classify them: accurate but heavier. **One-stage detectors** (YOLO, SSD, RetinaNet) predict boxes and classes in one pass, fast enough for real time; RetinaNet's focal loss closed most of the accuracy gap. **DETR** uses a CNN backbone with a transformer decoder that outputs a set of object queries, so it handles any number of objects without a fixed set of proposals; TrackFormer extends it to tracking. Non-maximum suppression removes duplicate boxes. Detection is scored with precision at an IoU threshold, AP across thresholds and mAP across classes. 3D detection works on point clouds, either with 3D convolutions on voxels or 2D convolutions on a bird's-eye view, and is computationally heavy. Tracking uses an extended Kalman filter or learned trackers such as SORT and DeepSORT. Semantic segmentation labels every pixel, and instance segmentation separates individual objects. Localization estimates the car's position and heading, with learned models such as PoseNet and VLocNet++.

**Behavior prediction** forecasts each agent's trajectory from perception output and an HD map. Inputs can be a rendered bird's-eye-view image, a vectorized map or a graph for a GNN; history is either drawn onto the image or encoded per frame with a CNN and combined over time with an LSTM. The output is future positions with uncertainty. The core difficulty is that the future is **multimodal**: a pedestrian may cross or wait, and the model has to represent both.

**Planning** takes the route, the map and the predictions, proposes candidate trajectories (with optimization or imitation learning), validates them against collisions and red lights, and ranks the survivors. Hierarchical reinforcement learning can split it into a high-level planner (yield, stop, turn, follow lane) and a low-level executor.

**Joint models** merge stages. Uber's Fast and Furious does detection, tracking and roughly one-second motion forecasting from voxelized LiDAR in a single SSD-like network, fusing time early or late. Uber's IntentNet adds a rasterized HD map and predicts one of eight intentions (keep lane, turn left and so on) plus a trajectory. Waymo's ChauffeurNet does prediction and planning together with imitation learning. Wayve showed fully end-to-end learning, training a lane-following policy with reinforcement learning in about 20 minutes without HD maps or hand-written rules.

## Worked design: will this pedestrian jaywalk?

**Problem.** Predict in real time whether a detected pedestrian will cross outside a crosswalk within a short horizon, such as the next second. This is harder than predicting vehicles, because a pedestrian's next move depends on body pose and activity. The ML task is binary classification per pedestrian.

**Metrics at two levels.** Component metrics: detection precision, AP and mAP, and precision, recall and F1 for the jaywalking classifier. End-to-end metrics: the rate of **manual driver interventions**, and **simulation error**, where recorded scenes from expert drivers are replayed through the system and its decisions are compared with what the expert did.

**Architecture.** A visual understanding system (camera-based pedestrian detection and tracking, optionally activity recognition) feeds a behavior prediction model. That model takes vision inputs (the pedestrian's cropped images over the last k frames as local context, plus semantically segmented scene images as global context) and non-vision inputs (the bounding-box trajectory, the context map with signs and street width, and attributes such as location and age group).

**Data.** Collect video of both jaywalking and normal crossing across urban and suburban areas, weather and times of day. Label each frame with bounding boxes, pose, activity tags (walking, standing, crossing, looking) and attributes, and tag each clip with weather and time. Later, use **targeted collection**: find cases where a safety driver had to intervene because of a pedestrian and have the last frames before it labelled. Augment with rotation, flips and brightness changes, or with GANs.

**Model.** Assume the car's existing detector and tracker supply cropped pedestrian images; if not, use a pre-trained Faster R-CNN, YOLO or SSD plus SORT or DeepSORT. Encode each frame with a CNN (for example Faster R-CNN fc6 features) and model time with a GRU (3D CNNs are the alternative). Encode pose (for example from OpenPose), trajectory and map context with their own GRUs, fuse vision and non-vision streams early, late or hierarchically, and classify with a fully connected layer or a random forest. Run ablations to choose the fusion strategy and encoders. Losses combine detection terms (MSE, binary cross-entropy, IoU) with binary cross-entropy for jaywalking. Transfer learning keeps the data need modest; the guide suggests fine-tuning on about 500 clips of 5–10 seconds at 30 fps.

**Serving and updates.** Optimize for the car's hardware with pruning, quantization and TensorRT, and keep retraining on new data as behavior and environments change. Discuss occlusion (reasoning about a pedestrian you cannot fully see) and poor lighting where visual signals are unreliable.

## Key takeaways

- The AV stack is perception, behavior prediction, planning and control, each with tight latency budgets.
- Choose detectors on the speed–accuracy trade-off: two-stage for accuracy, one-stage for real time, DETR for set-based detection without proposals.
- Trajectory prediction must handle multimodal futures; a single average path is often wrong.
- Evaluate safety systems end to end with intervention rates and replayed expert scenes, not only component metrics.
- Targeted data collection around interventions is the fastest way to improve the hardest cases.
