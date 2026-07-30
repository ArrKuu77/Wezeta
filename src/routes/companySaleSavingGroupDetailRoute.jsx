import CompanySaleCreateNewCustomer from "../pages/dashboardPage/CompanySaleGroupNoteDetail/CompanySaleCreateNewCustomer";
import CompanySaleCreateNewProduct from "../pages/dashboardPage/CompanySaleGroupNoteDetail/CompanySaleCreateNewProduct";
import CompanySaleGroupCreate from "../pages/dashboardPage/CompanySaleGroupNoteDetail/CompanySaleGroupCreate";
import CompanySaleListGroup from "../pages/dashboardPage/CompanySaleGroupNoteDetail/CompanySaleListGroup";

const companySaleSavingGroupDetailRoute = [
  {
    index: true,
    element: <CompanySaleListGroup />,
  },
  {
    path: "createSaleDetail",
    element: <CompanySaleGroupCreate />,
  },

  {
    path: "createSaleDetail/createNewCustomer",
    element: <CompanySaleCreateNewCustomer />,
  },
  {
    path: "createNewProduct",
    element: <CompanySaleCreateNewProduct />,
  },
];

export default companySaleSavingGroupDetailRoute;
