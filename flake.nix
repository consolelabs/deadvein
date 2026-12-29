{
  description = "See every connection your Mac makes, and cut the ones you don't want";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      system = "aarch64-darwin";
      pkgs = nixpkgs.legacyPackages.${system};
    in
    {
      packages.${system}.default = pkgs.stdenvNoCC.mkDerivation {
        pname = "deadvein";
        version = "0.1.0";

        src = pkgs.fetchurl {
          url = "https://github.com/consolelabs/deadvein/releases/download/v0.1.0/deadvein-macos-arm64.tar.gz";
          hash = "sha256-2DGq0a7/TBL4U6EhPpFJBeQPAZoCONjRZbCkn0LGoZg=";
        };
        sourceRoot = ".";

        dontConfigure = true;
        dontBuild = true;
        dontFixup = true;

        installPhase = ''
          runHook preInstall
          install -Dm755 deadvein $out/bin/deadvein
          runHook postInstall
        '';

        meta = {
          description = "See every connection your Mac makes, and cut the ones you don't want";
          homepage = "https://deadvein.console.so/";
          license = pkgs.lib.getLicenseFromSpdxId "GPL-3.0-only";
          mainProgram = "deadvein";
          platforms = [ system ];
          sourceProvenance = [ pkgs.lib.sourceTypes.binaryNativeCode ];
        };
      };
    };
}
