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
        version = "{{version}}";

        src = pkgs.fetchurl {
          url = "{{repo}}/releases/download/v{{version}}/{{tarball}}";
          hash = "{{sri}}";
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
          homepage = "{{homepage}}";
          license = pkgs.lib.getLicenseFromSpdxId "{{license}}";
          mainProgram = "deadvein";
          platforms = [ system ];
          sourceProvenance = [ pkgs.lib.sourceTypes.binaryNativeCode ];
        };
      };
    };
}
