import React, { useContext } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../../../components/ui/breadcrumb";
import { RouterContext } from "../../../contexts/router-context";
import { useLocalization } from "@/contexts/localization-context";

interface DataBreadcrumbProps {
  /** The page the reader is on — the last crumb of the trail. */
  current: React.ReactNode;
}

/**
 * The trail the data pages share: the dashboard, then the page itself.
 *
 * The dashboard crumb is a link and not a label. The reader who came from the
 * dashboard needs the way back, and the reader who opened the page directly
 * needs the way in — one crumb serves both, and it is the same crumb on every
 * data page, so the trail is learned once.
 */
const DataBreadcrumb: React.FC<DataBreadcrumbProps> = ({ current }) => {
  const { changePage } = useContext(RouterContext);
  const { t } = useLocalization();

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink
            className="cursor-pointer text-lg flex items-center gap-2"
            onClick={() => changePage("data", {}, true)}
          >
            {t("data.dataDashboard")}
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem className="cursor-pointer">
          <BreadcrumbPage className="text-lg gap-2 flex items-center justify-center">
            {current}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default DataBreadcrumb;
