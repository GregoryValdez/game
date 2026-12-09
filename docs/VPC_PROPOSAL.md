# VPC Proposal: Game Catalog (React + Flask + PostgreSQL + Polly)

This is a design proposal only. Nothing in it is deployed by code. You build
it by hand in the AWS console (see "Console build steps" below).

## Diagram

```text
                         Internet
                            |
                 +----------+----------+
                 |  Internet Gateway   |  gamecatalog-igw  (attached to the VPC)
                 +----------+----------+
                            |
+---------------------------|-----------------------------------------------+
| VPC  gamecatalog-vpc  10.0.0.0/16   (us-east-1)                            |
|                           |                                               |
|  +------------------------v--------------------------+                    |
|  | PUBLIC subnet  gamecatalog-public-1a  10.0.1.0/24 |  route: 0.0.0.0/0 -> IGW
|  |                                                   |                    |
|  |  [EC2 web]  React build served by nginx :80       |                    |
|  |             nginx proxies /api/*  -> Flask :8000  |                    |
|  |                                                   |                    |
|  |  [NAT Gateway] + Elastic IP   (optional, see #4)  |                    |
|  +------------------------+--------------------------+                    |
|                           | private IP only                               |
|  +------------------------v--------------------------+                    |
|  | PRIVATE subnet gamecatalog-private-1a 10.0.2.0/24 |  route: 0.0.0.0/0 -> NAT (if created)
|  |                                                   |                    |
|  |  [EC2 api]  Flask API :8000                       |                    |
|  |  PostgreSQL :5432 (same host, or RDS later)       |                    |
|  +---------------------------------------------------+                    |
|                                    |                                      |
+------------------------------------|--------------------------------------+
                                     v  (outbound only, via NAT)
                               Amazon Polly (public AWS endpoint)
```

## Answers

| # | Question | Answer |
| --- | --- | --- |
| 1 | Public subnet (React) | `gamecatalog-public-1a`, `10.0.1.0/24`, `us-east-1a`. Auto-assign public IPv4 is on. Its route table sends `0.0.0.0/0` to the internet gateway. |
| 2 | Private subnet (Flask API) | `gamecatalog-private-1a`, `10.0.2.0/24`, `us-east-1a`. No public IPs. Its route table has no route to the internet gateway. PostgreSQL also lives here. |
| 3 | Where the internet gateway attaches | To the **VPC** (`gamecatalog-vpc`), not to a subnet. A subnet becomes "public" only because its route table has `0.0.0.0/0 -> igw`. |
| 4 | Where the NAT gateway sits | In the **public** subnet (`gamecatalog-public-1a`), with an Elastic IP. The **private** route table gets `0.0.0.0/0 -> nat-...`. Traffic goes private subnet → NAT → IGW → internet. |

## Why this layout fits this app

- **Browser to React (public).** Users load the React bundle over HTTP/HTTPS, so
  the web server needs a public IP and a route to the IGW.
- **Flask stays private.** Flask holds the database connection and the AWS
  credentials used for Polly (README: "The browser never calls AWS"). Nothing
  on the internet needs to reach it directly.
- **The browser cannot reach a private subnet.** Today `VITE_API_BASE_URL` is
  `http://localhost:8000`, and the browser calls Flask directly. Once Flask is
  in a private subnet, that stops working. The web server has to proxy the
  API: nginx on the public box forwards `/api/*` to the Flask instance's
  private IP on port 8000, and `VITE_API_BASE_URL` becomes `/api`. Because the
  browser now sees one origin, CORS stops mattering in production.
  `FRONTEND_ORIGIN` still matters for local development.
- **Flask needs outbound internet for Polly.** `polly_service.py` calls the
  public Polly endpoint through boto3. A private subnet without a NAT gateway
  cannot reach it, so `/games/<id>/speech` would return `502`. Pick one fix:
  - **NAT gateway** (#4). It is simple and also covers `pip install` and OS
    updates. It costs money every hour it exists, even when idle, so delete it
    after the lab.
  - **VPC interface endpoint for Polly** (`com.amazonaws.us-east-1.polly`).
    Traffic to Polly stays inside AWS. It also bills hourly, and it does not
    help with `pip` or OS updates.
- **Credentials.** On EC2, give the api instance an IAM instance profile that
  allows `polly:SynthesizeSpeech` instead of using `~/.aws` keys. boto3 picks
  it up automatically.

## Security groups

| SG | Attached to | Inbound | Outbound |
| --- | --- | --- | --- |
| `gamecatalog-web-sg` | web EC2 | 80 (and 443) from `0.0.0.0/0`; 22 from **your IP only** | all |
| `gamecatalog-api-sg` | api EC2 | 8000 from `gamecatalog-web-sg`; 22 from `gamecatalog-web-sg` (bastion hop) | all |
| `gamecatalog-db-sg` (only if you split PostgreSQL to RDS later) | RDS | 5432 from `gamecatalog-api-sg` | all |

Reference security groups by ID instead of by CIDR, so the rules keep working
when instance IPs change.

## Route tables

| Route table | Associated subnet | Routes |
| --- | --- | --- |
| `gamecatalog-public-rt` | `gamecatalog-public-1a` | `10.0.0.0/16 -> local`, `0.0.0.0/0 -> gamecatalog-igw` |
| `gamecatalog-private-rt` | `gamecatalog-private-1a` | `10.0.0.0/16 -> local`; add `0.0.0.0/0 -> gamecatalog-nat` only if you create the NAT |

Leave the VPC's default (main) route table unused, with no internet route.
Then any subnet you forget to associate stays private by default.

## Known limits (fine for a lab, change later)

- One Availability Zone, so there is no high availability. An ALB and RDS
  both require subnets in **two** AZs. When you get there, add
  `10.0.3.0/24` (public-1b) and `10.0.4.0/24` (private-1b) in `us-east-1b`.
- HTTP only until you add a certificate (ACM + ALB) for HTTPS.
- Keep the region `us-east-1` so it matches the Polly default in
  `polly_service.py`.

## Console build steps (do these yourself)

Use region **us-east-1 (N. Virginia)**. Choose **VPC only** in the create
wizard, not "VPC and more", so you build each piece yourself.

1. **VPC.** Go to VPC console, then Your VPCs, then Create VPC. Choose *VPC
   only*. Name `gamecatalog-vpc`, IPv4 CIDR `10.0.0.0/16`, no IPv6, tenancy
   Default. Create it.
   - Then go to Actions, then Edit VPC settings, and turn on **DNS hostnames**
     (DNS resolution should already be on).
2. **Public subnet.** Go to Subnets, then Create subnet. VPC
   `gamecatalog-vpc`, name `gamecatalog-public-1a`, AZ `us-east-1a`, CIDR
   `10.0.1.0/24`.
   - Select it, then Actions, then Edit subnet settings, and turn on
     **Auto-assign public IPv4**.
3. **Private subnet.** Create subnet. Name `gamecatalog-private-1a`, AZ
   `us-east-1a`, CIDR `10.0.2.0/24`. Leave auto-assign public IP **off**.
4. **Internet gateway.** Go to Internet gateways, then Create, and name it
   `gamecatalog-igw`. Then Actions, then **Attach to VPC**, and pick
   `gamecatalog-vpc`.
5. **Public route table.** Go to Route tables, then Create. Name
   `gamecatalog-public-rt`, VPC `gamecatalog-vpc`.
   - Routes tab, then Edit routes, then Add route: `0.0.0.0/0`, target
     *Internet Gateway*, `gamecatalog-igw`.
   - Subnet associations tab, then Edit: tick `gamecatalog-public-1a`.
6. **Private route table.** Create `gamecatalog-private-rt` in
   `gamecatalog-vpc`.
   - Subnet associations: tick `gamecatalog-private-1a`.
   - Do not add an internet route yet.
7. **NAT gateway (optional; it bills hourly).** Go to NAT gateways, then
   Create. Name `gamecatalog-nat`, subnet **`gamecatalog-public-1a`**,
   connectivity *Public*, then **Allocate Elastic IP**. Wait until its status
   is *Available*.
   - Edit `gamecatalog-private-rt` routes and add `0.0.0.0/0` with target
     *NAT Gateway* `gamecatalog-nat`.
8. **Security groups.** Create `gamecatalog-web-sg` and `gamecatalog-api-sg`
   in `gamecatalog-vpc`, using the rules in the table above.

### Check your work

- Open the **Resource map** tab on `gamecatalog-vpc`. It should show
  public-1a → public-rt → igw, and private-1a → private-rt (→ nat, if
  created).
- The public route table has an `igw-` target. The private one does not.
- The NAT gateway's subnet is the **public** one. Putting it in the private
  subnet is the most common mistake, and that NAT cannot reach the internet.

### Teardown (to avoid charges)

Delete these in order: NAT gateway, then release its Elastic IP, then any EC2
instances, then the VPC. Deleting the VPC removes its subnets, route tables,
IGW, and security groups. An Elastic IP that is still allocated but unattached
also bills.
