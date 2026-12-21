import styled from "styled-components";
import { useCampaignDetails } from "../../hooks/useCampaignDetails";
import useToken from "../../hooks/useToken";
import { alpha, colors } from "../../styles/tokens";

export default function SheetCampaignLabel({ campaignUuid }: { campaignUuid: string }) {
  const { token } = useToken();
  const { data } = useCampaignDetails(token, campaignUuid);
  if (!data?.name) return null;

  return (
    <Label>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-label="Campanha"
        role="img"
      >
        <path d="M5 20V5a2 2 0 0 1 2-2h13v14H7a2 2 0 0 0 0 4h13m-1-4v4M11 3v9l2.5-2 2.5 2V3" />
      </svg>
      {data.name}
    </Label>
  );
}

const Label = styled.div`
  position: absolute;
  top: 2.25cqi;
  left: var(--campaign-inset, 0px);
  max-width: calc(100% - var(--campaign-inset, 0px) - var(--campaign-end, 2cqi));
  overflow-wrap: anywhere;
  display: flex;
  align-items: center;
  gap: 1.1cqi;
  padding: 1.1cqi 2cqi 1.1cqi 2.5cqi;
  border-radius: 0 5px 5px 0;
  background: ${alpha(colors.shade, 0.72)};
  color: ${colors.textPrimary};
  font-size: clamp(12px, 2.35cqi, 21px);
  font-weight: 600;
  line-height: 1.2;

  svg {
    width: 1em;
    height: 1em;
    flex: none;
    color: ${colors.statusCampaign};
  }
`;
