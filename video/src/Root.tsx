import { Composition, type CalculateMetadataFunction, Still } from "remotion";
import { LeadCallVideo } from "./LeadCallVideo";
import { Thumbnail } from "./Thumbnail";
import {
  DEFAULT_VOICEOVER_MANIFEST,
  FPS,
  getTotalDurationInFrames
} from "./data/scenes";

export type LeadCallVideoProps = {
  mode?: "submission" | "preview";
};

const calculateMetadata: CalculateMetadataFunction<LeadCallVideoProps> = async () => {
  return {
    durationInFrames: getTotalDurationInFrames(DEFAULT_VOICEOVER_MANIFEST)
  };
};

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="LeadCallHackathon"
        component={LeadCallVideo}
        defaultProps={{ mode: "submission" }}
        durationInFrames={getTotalDurationInFrames(DEFAULT_VOICEOVER_MANIFEST)}
        calculateMetadata={calculateMetadata}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Still id="LeadCallThumbnail" component={Thumbnail} width={1920} height={1080} />
    </>
  );
};
